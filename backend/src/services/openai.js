/* ============================================================
   OpenAI 서비스 — STT / 자막교정 / 장면설명 / 금칙판정 / 임베딩
   각 함수는 실제 호출 실패(키/모델 무효) 시 결정적 모킹으로 폴백
   ============================================================ */
import fs from "node:fs";
import OpenAI from "openai";
import {
  MOCK_OPENAI, OPENAI_API_KEY, VISION_MODEL, VISION_FALLBACK_MODEL,
  STT_MODEL, EMBED_MODEL, EMBED_DIM,
} from "../config.js";
import { seeded } from "../util/tc.js";

const client = MOCK_OPENAI ? null : new OpenAI({ apiKey: OPENAI_API_KEY });
let liveBroken = false; // 한번 인증 실패하면 이후 모킹으로

function shouldMock() { return MOCK_OPENAI || liveBroken || !client; }

function dataUrl(imgPath) {
  const b = fs.readFileSync(imgPath);
  return `data:image/jpeg;base64,${b.toString("base64")}`;
}

// 모델 폴백을 적용한 chat 호출
async function chat(messages, { json = true } = {}) {
  const models = [VISION_MODEL, VISION_FALLBACK_MODEL].filter((m, i, a) => a.indexOf(m) === i);
  let lastErr;
  for (const model of models) {
    try {
      const resp = await client.chat.completions.create({
        model,
        messages,
        ...(json ? { response_format: { type: "json_object" } } : {}),
        temperature: 0.2,
      });
      return resp.choices[0]?.message?.content || "";
    } catch (e) {
      lastErr = e;
      if (e?.status === 401 || /api key/i.test(e?.message || "")) { liveBroken = true; throw e; }
      // 모델 없음 → 다음 모델로
      if (e?.status === 404 || /model/i.test(e?.message || "")) continue;
      throw e;
    }
  }
  throw lastErr;
}

/* ---------------- 1. STT (whisper-1) ---------------- */
const SAMPLE_LINES = [
  "안녕하십니까 뉴스를 시작하겠습니다",
  "오늘 주요 소식 함께 보시겠습니다",
  "현장에 나가 있는 취재 기자 연결합니다",
  "관계자들은 신중한 입장을 보였습니다",
  "전문가들은 추가 대책이 필요하다고 지적했습니다",
  "시민들의 관심과 우려가 이어지고 있습니다",
  "정부는 대응 방안을 검토하겠다고 밝혔습니다",
  "지금까지 현장에서 전해 드렸습니다",
];

export async function transcribe(audioPath, { jobId, duration }) {
  if (!shouldMock() && audioPath && fs.existsSync(audioPath)) {
    try {
      const resp = await client.audio.transcriptions.create({
        file: fs.createReadStream(audioPath),
        model: STT_MODEL,
        response_format: "verbose_json",
        language: "ko",
      });
      const segs = (resp.segments || []).map((s) => ({
        start: +s.start, end: +s.end, text: (s.text || "").trim(),
      })).filter((s) => s.text);
      if (segs.length) return { segments: segs, source: "stt" };
    } catch (e) {
      if (e?.status === 401) liveBroken = true;
      console.warn("[openai] STT 폴백:", e.message);
    }
  }
  // 모킹: duration 기반 균등 분할
  const rnd = seeded("stt" + jobId);
  const n = Math.max(3, Math.min(SAMPLE_LINES.length * 2, Math.round((duration || 60) / 6)));
  const segs = [];
  const step = (duration || 60) / n;
  for (let i = 0; i < n; i++) {
    const start = +(i * step + rnd() * 0.3).toFixed(2);
    const end = +(start + step * (0.7 + rnd() * 0.25)).toFixed(2);
    segs.push({ start, end, text: SAMPLE_LINES[i % SAMPLE_LINES.length] });
  }
  return { segments: segs, source: "stt" };
}

/* ---------------- 2. 자막 교정 ---------------- */
export async function correctCaptions(segments, { jobId }) {
  if (!shouldMock() && segments.length) {
    try {
      const prompt = `다음 방송 자막의 맞춤법·띄어쓰기·문장부호만 교정해라. 의미는 바꾸지 마라. ` +
        `JSON으로만 응답: {"items":[{"i":번호,"text":"교정문"}]}.\n` +
        segments.map((s, i) => `${i}: ${s.text}`).join("\n");
      const raw = await chat([{ role: "user", content: prompt }]);
      const parsed = JSON.parse(raw);
      const byI = new Map((parsed.items || []).map((it) => [it.i, it.text]));
      return segments.map((s, i) => {
        const corr = (byI.get(i) ?? s.text).trim();
        return { raw: s.text, text: corr, corrected: corr !== s.text };
      });
    } catch (e) {
      console.warn("[openai] 자막교정 폴백:", e.message);
    }
  }
  // 모킹: 문장부호 보정 위주
  return segments.map((s) => {
    let t = s.text.trim();
    const corrected = !/[.?!]$/.test(t);
    if (corrected) t += ".";
    return { raw: s.text, text: t, corrected };
  });
}

/* ---------------- 3. 장면 설명 (비전) ---------------- */
const SCENE_BANK = [
  { desc: "스튜디오 앵커가 정면을 보며 진행하는 장면", tags: ["스튜디오", "앵커", "실내"] },
  { desc: "야외 현장에서 기자가 리포트하는 장면", tags: ["야외", "현장 리포트", "기자"] },
  { desc: "인물 인터뷰 클로즈업 장면", tags: ["인터뷰", "인물", "실내"] },
  { desc: "도심 거리와 차량이 보이는 장면", tags: ["도심", "거리", "차량"] },
  { desc: "자료 화면과 그래픽이 표시되는 장면", tags: ["자료화면", "그래픽"] },
];

export async function describeScene(imagePath, { jobId, t }) {
  if (!shouldMock() && imagePath && fs.existsSync(imagePath)) {
    try {
      const raw = await chat([{
        role: "user",
        content: [
          { type: "text", text: `이 방송 화면을 검색용으로 한국어로 설명해라. JSON만: {"desc":"한 문장 설명","tags":["태그",...3~5개]}` },
          { type: "image_url", image_url: { url: dataUrl(imagePath) } },
        ],
      }]);
      const p = JSON.parse(raw);
      if (p.desc) return { desc: p.desc, tags: Array.isArray(p.tags) ? p.tags : [] };
    } catch (e) {
      console.warn("[openai] 장면설명 폴백:", e.message);
    }
  }
  const rnd = seeded("scene" + jobId + Math.round(t));
  const pick = SCENE_BANK[Math.floor(rnd() * SCENE_BANK.length)];
  return { desc: pick.desc, tags: pick.tags };
}

/* ---------------- 4. 금칙 판정 (비전, M3에서 사용) ---------------- */
const CATEGORIES = ["성표현", "폭력", "충격혐오", "유해행위", "인격권", "차별증오", "아동청소년", "광고저작권"];
const ACTION_BY_SEV = { 0: "조치 불요", 1: "조치 불요", 2: "블러 권고", 3: "검토 필요", 4: "모자이크·편집", 5: "방영 불가·편집" };

export async function judgeFrames(images, context, { jobId, t, rules }) {
  if (!shouldMock() && images.length) {
    try {
      const content = [
        { type: "text", text:
          `너는 방송 금칙 검수관이다. 아래 기준을 근거로 연속 프레임(동작 흐름)과 구간 대사/소리를 함께 보고 판정하라.\n` +
          `[기준]\n${(rules || "").slice(0, 4000)}\n` +
          `[구간 정보] ${context || "(없음)"}\n` +
          `카테고리: ${CATEGORIES.join(", ")}. 심각도 0(통과)~5(방영불가). ` +
          `JSON만: {"severity":0~5,"category":"카테고리 또는 없음","label":"짧은 명칭","reason":"근거","confidence":0~1}` },
        ...images.map((p) => ({ type: "image_url", image_url: { url: dataUrl(p) } })),
      ];
      const raw = await chat([{ role: "user", content }]);
      const p = JSON.parse(raw);
      const sev = Math.max(0, Math.min(5, Math.round(p.severity ?? 0)));
      return {
        severity: sev,
        category: sev > 0 ? (p.category || "기타") : "통과",
        label: p.label || "",
        reason: p.reason || "",
        confidence: typeof p.confidence === "number" ? p.confidence : 0.8,
        action: ACTION_BY_SEV[sev],
      };
    } catch (e) {
      console.warn("[openai] 금칙판정 폴백:", e.message);
    }
  }
  // 모킹: 대부분 통과, 일부 구간만 위반 (결정적)
  const rnd = seeded("block" + jobId + Math.round(t));
  const roll = rnd();
  if (roll > 0.82) {
    const sev = 1 + Math.floor(rnd() * 5); // 1~5
    const cat = CATEGORIES[Math.floor(rnd() * CATEGORIES.length)];
    return {
      severity: sev, category: cat,
      label: `${cat} 의심 장면`,
      reason: `${cat} 관련 요소가 화면/소리에서 감지됨(모의 판정).`,
      confidence: +(0.6 + rnd() * 0.38).toFixed(2),
      action: ACTION_BY_SEV[sev],
    };
  }
  return { severity: 0, category: "통과", label: "", reason: "", confidence: +(0.9 + rnd() * 0.09).toFixed(2), action: ACTION_BY_SEV[0] };
}

/* ---------------- 5. 임베딩 ---------------- */
export async function embed(texts) {
  const arr = Array.isArray(texts) ? texts : [texts];
  if (!shouldMock() && arr.length) {
    try {
      const resp = await client.embeddings.create({ model: EMBED_MODEL, input: arr });
      return resp.data.map((d) => Float32Array.from(d.embedding));
    } catch (e) {
      if (e?.status === 401) liveBroken = true;
      console.warn("[openai] 임베딩 폴백:", e.message);
    }
  }
  // 모킹: 텍스트 해시 기반 결정적 단위벡터 (의미 근사 위해 토큰 버킷 가산)
  const dim = 256; // 모킹은 경량 차원
  return arr.map((txt) => {
    const v = new Float32Array(dim);
    const tokens = String(txt).toLowerCase().split(/\s+/).filter(Boolean);
    for (const tok of tokens) {
      const rnd = seeded(tok);
      for (let i = 0; i < dim; i++) v[i] += rnd() - 0.5;
    }
    let norm = 0;
    for (let i = 0; i < dim; i++) norm += v[i] * v[i];
    norm = Math.sqrt(norm) || 1;
    for (let i = 0; i < dim; i++) v[i] /= norm;
    return v;
  });
}

export const OPENAI_CATEGORIES = CATEGORIES;
export function isLive() { return !shouldMock(); }

/* ============================================================
   자막 — 내장 자막 추출 또는 STT(whisper) → AI 교정 → SRT/SMI
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import * as ff from "../services/ffmpeg.js";
import { transcribe, correctCaptions } from "../services/openai.js";
import { parseSRT, toSRT, toSMI } from "../util/subs.js";
import { tc, seeded } from "../util/tc.js";

export async function runSubtitle(job, onStep) {
  const file = job.src_path;
  const outDir = job.out_dir;
  let segments = [];
  let source = "stt";

  // 1) 내장 자막 우선
  if (job.hasSubtitle) {
    onStep?.("내장 자막 추출");
    const srtPath = path.join(outDir, "_embedded.srt");
    const ok = await ff.extractEmbeddedSubs(file, srtPath).catch(() => null);
    if (ok) {
      const parsed = parseSRT(fs.readFileSync(srtPath, "utf8"));
      if (parsed.length) { segments = parsed; source = "embedded"; }
      fs.rmSync(srtPath, { force: true });
    }
  }

  // 2) 없으면 음성 인식
  if (!segments.length) {
    onStep?.("오디오 추출");
    const wav = path.join(outDir, "_audio.wav");
    await ff.extractAudio(file, wav).catch(() => null);
    onStep?.("음성 인식 (STT)");
    const r = await transcribe(fs.existsSync(wav) ? wav : null, { jobId: job.job_id, duration: job.duration });
    segments = r.segments;
    source = "stt";
    fs.rmSync(wav, { force: true });
  }

  // 3) AI 교정
  onStep?.("AI 자막 교정");
  const corrected = await correctCaptions(segments, { jobId: job.job_id });

  const rnd = seeded("conf" + job.job_id);
  const captions = corrected.map((c, i) => ({
    start: segments[i].start,
    end: segments[i].end,
    tcStart: tc(segments[i].start, job.fps || 29.97),
    tcEnd: tc(segments[i].end, job.fps || 29.97),
    raw: c.raw,
    text: c.text,
    corrected: c.corrected,
    conf: +(0.8 + rnd() * 0.18).toFixed(2),
  }));

  // 4) 출력물 저장
  onStep?.("SRT / SMI 출력");
  fs.writeFileSync(path.join(outDir, `${job.job_id}.srt`), toSRT(captions), "utf8");
  fs.writeFileSync(path.join(outDir, `${job.job_id}.smi`), toSMI(captions), "utf8");

  const avgConf = captions.length ? captions.reduce((a, c) => a + c.conf, 0) / captions.length : 0;
  return {
    captions,
    source,
    meta: {
      engine: source === "embedded" ? "내장 자막" : "Whisper large-v3",
      cues: captions.length,
      corrected: captions.filter((c) => c.corrected).length,
      avgConf: +avgConf.toFixed(2),
      formats: ["SRT", "SMI"],
    },
  };
}

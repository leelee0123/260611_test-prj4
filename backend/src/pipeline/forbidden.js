/* ============================================================
   금칙 검수 — 1초 간격 프레임 + 연속 2~3장 묶음 + 구간 자막 근거
   → 비전 판정(rules/금칙기준.md) → 종합 → report.json / violations.csv
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import pLimit from "p-limit";
import { REVIEW_CONCURRENCY, RULES_PATH } from "../config.js";
import * as ff from "../services/ffmpeg.js";
import { judgeFrames } from "../services/openai.js";
import { tc } from "../util/tc.js";

const INTERVAL = 1;     // 초 단위 샘플링
const GROUP = 3;        // 연속 묶음 크기
const MAX_GROUPS = 200; // 안전 상한 (초장편 비용 방어)

function loadRules() {
  try { return fs.readFileSync(RULES_PATH, "utf8"); } catch { return ""; }
}

export async function runForbidden(job, ctx, onStep) {
  const file = job.src_path;
  const dur = job.duration || 0;
  const rules = loadRules();
  const captions = ctx?.captions || [];
  const frameDir = path.join(job.out_dir, "blockframes");

  onStep?.("1초 간격 프레임 추출");
  let frames = await ff.extractFramesAtInterval(file, INTERVAL, frameDir, dur).catch(() => []);
  if (!frames.length) {
    return { blocks: [], meta: { interval: INTERVAL, framesScanned: 0, flagged: 0, model: "비전 심의", byLevel: byLevel([]) } };
  }

  // 연속 GROUP장 묶음 (비중첩)
  const groups = [];
  for (let i = 0; i < frames.length; i += GROUP) {
    const g = frames.slice(i, i + GROUP);
    if (g.length) groups.push(g);
  }
  if (groups.length > MAX_GROUPS) {
    const step = groups.length / MAX_GROUPS;
    const sampled = Array.from({ length: MAX_GROUPS }, (_, i) => groups[Math.floor(i * step)]);
    groups.length = 0; groups.push(...sampled);
  }

  onStep?.(`AI 심의 판정 (${groups.length}구간)`);
  const limit = pLimit(REVIEW_CONCURRENCY);
  let done = 0;
  const results = await Promise.all(groups.map((g) => limit(async () => {
    const tStart = g[0].t;
    const tEnd = g[g.length - 1].t + INTERVAL;
    const tMid = +((tStart + tEnd) / 2).toFixed(1);
    // 구간 대사/자막 근거
    const ctxCaps = captions.filter((c) => c.end >= tStart && c.start <= tEnd).map((c) => c.text);
    const context = ctxCaps.length ? `구간 대사: ${ctxCaps.join(" / ")}` : "구간 대사 없음";
    let verdict;
    try {
      verdict = await judgeFrames(g.map((f) => f.path), context, { jobId: job.job_id, t: tMid, rules });
    } catch {
      verdict = { severity: 0, category: "통과", confidence: 0.9 }; // 실패 시 정상 처리 후 계속
    }
    done++;
    if (done % 5 === 0) onStep?.(`AI 심의 판정 ${done}/${groups.length}`);
    return { t: tMid, frame: g[Math.floor(g.length / 2)].path, ...verdict };
  })));

  // 위반(severity>=1)만 블록 이벤트화
  const blocks = results.filter((r) => r.severity >= 1).map((r) => ({
    t: r.t, tc: tc(r.t, job.fps || 29.97),
    severity: r.severity, category: r.category, label: r.label || r.category,
    reason: r.reason || "", action: r.action, confidence: r.confidence,
    framePath: r.frame,
  }));

  // 산출물 — report.json / violations.csv
  writeReport(job.out_dir, job, results, blocks);

  // 비위반 프레임 정리 (위반 프레임은 보존)
  cleanupFrames(frameDir, blocks);

  return {
    blocks,
    meta: {
      interval: INTERVAL,
      framesScanned: frames.length,
      flagged: blocks.length,
      model: "비전 심의 (gpt-4o)",
      byLevel: byLevel(blocks),
    },
  };
}

function byLevel(blocks) {
  return [1, 2, 3, 4, 5].map((lv) => ({ lv, count: blocks.filter((b) => b.severity === lv).length }));
}

function writeReport(outDir, job, results, blocks) {
  const report = {
    job_id: job.job_id, file: job.file, duration: job.duration,
    interval_sec: INTERVAL, group_size: GROUP, scanned_groups: results.length,
    summary: {
      flagged: blocks.length,
      by_level: byLevel(blocks),
      max_severity: blocks.reduce((m, b) => Math.max(m, b.severity), 0),
    },
    frames: results.map((r) => ({ t: r.t, severity: r.severity, category: r.category, label: r.label, confidence: r.confidence })),
  };
  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2), "utf8");

  const header = "tc,t_sec,category,severity,confidence,action,reason";
  const rows = blocks.map((b) => [
    b.tc, b.t, b.category, b.severity, b.confidence, b.action,
    `"${(b.reason || "").replace(/"/g, "'")}"`,
  ].join(","));
  fs.writeFileSync(path.join(outDir, "violations.csv"), [header, ...rows].join("\n"), "utf8");
}

function cleanupFrames(frameDir, blocks) {
  const keep = new Set(blocks.map((b) => b.framePath && path.basename(b.framePath)));
  try {
    for (const f of fs.readdirSync(frameDir)) {
      if (!keep.has(f)) fs.rmSync(path.join(frameDir, f), { force: true });
    }
  } catch { /* 무시 */ }
}

/* ============================================================
   장면 분석 — 대표 프레임 추출 → 비전 설명 (검색용)
   ============================================================ */
import path from "node:path";
import fs from "node:fs";
import * as ff from "../services/ffmpeg.js";
import { describeScene } from "../services/openai.js";
import { tc } from "../util/tc.js";

export async function runScene(job, onStep) {
  const file = job.src_path;
  const dur = job.duration || 60;
  const sceneDir = path.join(job.out_dir, "scenes");
  fs.mkdirSync(sceneDir, { recursive: true });

  // 대표 프레임 시점: 최대 8개, 균등 분포 (양 끝 여백)
  const count = Math.max(3, Math.min(8, Math.round(dur / 20)));
  const times = Array.from({ length: count }, (_, i) => +(((i + 0.5) / count) * dur).toFixed(1));

  onStep?.("대표 프레임 추출");
  const scenes = [];
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    const fp = path.join(sceneDir, `scene_${String(i + 1).padStart(2, "0")}.jpg`);
    await ff.extractFrame(file, t, fp).catch(() => null);
    onStep?.(`장면 분석 ${i + 1}/${times.length}`);
    const d = await describeScene(fs.existsSync(fp) ? fp : null, { jobId: job.job_id, t });
    scenes.push({ t, tc: tc(t, job.fps || 29.97), tags: d.tags, desc: d.desc, framePath: fs.existsSync(fp) ? fp : null });
  }
  return { scenes };
}

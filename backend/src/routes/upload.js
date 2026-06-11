/* ============================================================
   업로드 — 파일 수신 → 프로브 → 잡 생성 → 처리 큐 투입
   ============================================================ */
import { Router } from "express";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { UPLOAD_ROOT, OUTPUT_ROOT, PROJECT_ROOT } from "../config.js";
import { ffprobe } from "../services/ffmpeg.js";
import * as repo from "../repo.js";
import { durLabel, humanSize } from "../util/tc.js";
import { enqueue } from "../pipeline/orchestrator.js";

const router = Router();
const upload = multer({ dest: UPLOAD_ROOT, limits: { fileSize: 80 * 1024 * 1024 * 1024 } });

function newJobId() {
  let id;
  do { id = crypto.randomBytes(2).toString("hex").toUpperCase(); } while (repo.getJob(id));
  return id;
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

async function ingest(srcPath, originalName, sizeBytes, extra = {}) {
  const jobId = newJobId();
  const outDir = path.join(OUTPUT_ROOT, `${stamp()}_${jobId}`);
  fs.mkdirSync(outDir, { recursive: true });

  const probe = await ffprobe(srcPath).catch(() => ({}));
  const v = probe.video || {};
  const job = repo.createJob({
    job_id: jobId,
    program: extra.program || null,
    dept: extra.dept || null,
    file: originalName,
    src_path: srcPath,
    out_dir: outDir,
    container: probe.container || path.extname(originalName).slice(1),
    codec: v.codec || "",
    resolution: v.width ? `${v.width}×${v.height}` : "",
    fps: v.fps || 0,
    duration: probe.duration || 0,
    dur_label: durLabel(probe.duration || 0),
    size: humanSize(sizeBytes),
    size_bytes: sizeBytes,
    audio_layout: probe.audioCount ? `${probe.audioCount}ch` : "—",
    status: "대기",
  });

  // 처리에 필요한 부가 정보
  const runtime = { ...job, src_path: srcPath, out_dir: outDir, duration: probe.duration || 0, fps: v.fps || 0, hasSubtitle: !!probe.hasSubtitle, codec: v.codec || "", resolution: v.width ? `${v.width}×${v.height}` : "" };
  enqueue(runtime);
  return job;
}

// 브라우저 업로드 (다중) — 각 파일마다 잡 생성 후 큐 투입
router.post("/", upload.array("video", 50), async (req, res, next) => {
  try {
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ error: "video 파일이 필요합니다" });
    const jobs = [];
    for (const f of files) jobs.push(await ingest(f.path, f.originalname, f.size, req.body || {}));
    res.json({ jobs });
  } catch (e) { next(e); }
});

// 샘플 목록
router.get("/samples", (_req, res) => {
  const dir = path.join(PROJECT_ROOT, "samples");
  if (!fs.existsSync(dir)) return res.json({ samples: [] });
  const files = fs.readdirSync(dir).filter((f) => /\.(mp4|mov|mxf|mkv|avi)$/i.test(f));
  res.json({ samples: files.map((f) => ({ name: f, size: humanSize(fs.statSync(path.join(dir, f)).size) })) });
});

// 샘플 처리 (단일 name 또는 다중 names)
router.post("/sample", async (req, res, next) => {
  try {
    const names = (req.body?.names && Array.isArray(req.body.names) ? req.body.names : [req.body?.name])
      .map((n) => (n || "").trim()).filter(Boolean);
    if (!names.length) return res.status(400).json({ error: "샘플 이름이 필요합니다" });
    const jobs = [];
    for (const name of names) {
      const src = path.join(PROJECT_ROOT, "samples", path.basename(name));
      if (!fs.existsSync(src)) continue;
      jobs.push(await ingest(src, name, fs.statSync(src).size, { program: "샘플" }));
    }
    if (!jobs.length) return res.status(404).json({ error: "샘플을 찾을 수 없습니다" });
    res.json({ jobs });
  } catch (e) { next(e); }
});

export default router;

/* ============================================================
   잡 — 목록 / 통계 / 상세 리포트 / 검수 상태 / 삭제
   ============================================================ */
import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import * as repo from "../repo.js";
import { toJob, assembleReport } from "../serialize.js";
import { getState } from "../pipeline/progress.js";
import { writeOpsDoc } from "../services/opsdoc.js";
import { extractFrame } from "../services/ffmpeg.js";

const router = Router();

// 원본 영상 스트리밍 (Range 지원 — <video> 미리보기)
router.get("/:id/video", (req, res) => {
  const job = repo.getJob(req.params.id);
  if (!job?.src_path || !fs.existsSync(job.src_path)) return res.status(404).json({ error: "영상 없음" });
  res.sendFile(job.src_path);
});

// 타임코드 프레임 썸네일 (디스크 캐시)
router.get("/:id/frame", async (req, res) => {
  const job = repo.getJob(req.params.id);
  if (!job?.src_path || !fs.existsSync(job.src_path)) return res.status(404).json({ error: "영상 없음" });
  const t = Math.max(0, parseFloat(req.query.t || "0") || 0);
  const dir = path.join(job.out_dir, "thumbs");
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `t${t.toFixed(1)}.jpg`);
  if (!fs.existsSync(f)) await extractFrame(job.src_path, t, f).catch(() => null);
  if (!fs.existsSync(f)) return res.status(404).json({ error: "프레임 추출 실패" });
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.sendFile(f);
});

// 운영절차서 재생성 (DB 기반)
router.post("/:id/opsdoc", (req, res) => {
  const job = repo.getJob(req.params.id);
  if (!job) return res.status(404).json({ error: "없음" });
  const rep = assembleReport(req.params.id);
  const ctx = { tech: { loudness: rep.techQC.loudness }, captions: rep.captions, block: { blocks: rep.block }, scenes: rep.sceneTags };
  const p = writeOpsDoc(job, ctx);
  res.json({ ok: true, path: p });
});

// 산출물 다운로드
router.get("/:id/output/:name", (req, res) => {
  const job = repo.getJob(req.params.id);
  if (!job?.out_dir) return res.status(404).json({ error: "없음" });
  const f = path.join(job.out_dir, path.basename(req.params.name));
  if (!fs.existsSync(f)) return res.status(404).json({ error: "파일 없음" });
  res.download(f);
});

// 목록 + 통계 (대시보드/홈)
router.get("/", (_req, res) => {
  res.json({ jobs: repo.listJobs().map(toJob), stats: repo.jobStats() });
});

// 진행 상태 스냅샷 (SSE 보조)
router.get("/:id/progress", (req, res) => {
  res.json(getState(req.params.id) || { status: repo.getJob(req.params.id)?.status || "unknown" });
});

// 상세 리포트
router.get("/:id", (req, res) => {
  const report = assembleReport(req.params.id);
  if (!report) return res.status(404).json({ error: "잡을 찾을 수 없습니다" });
  res.json({ job: toJob(repo.getJob(req.params.id)), report });
});

// 검수 상태 변경 (승인/반려/검수중)
router.patch("/:id/review", (req, res) => {
  const { review } = req.body || {};
  if (!["미검수", "검수중", "승인", "반려"].includes(review)) return res.status(400).json({ error: "잘못된 상태" });
  if (!repo.getJob(req.params.id)) return res.status(404).json({ error: "없음" });
  repo.updateJob(req.params.id, { review });
  res.json({ ok: true });
});

// 삭제 (처리 중이면 거부)
router.delete("/:id", (req, res) => {
  const job = repo.getJob(req.params.id);
  if (!job) return res.status(404).json({ error: "없음" });
  if (job.status === "처리중") return res.status(409).json({ error: "처리 중인 영상은 삭제할 수 없습니다" });
  repo.deleteJob(req.params.id);
  res.json({ ok: true });
});

export default router;

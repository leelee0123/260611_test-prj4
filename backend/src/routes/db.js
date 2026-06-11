/* ============================================================
   DB 뷰어 — SQLite 테이블 브라우저 (프런트 dbTables 형태)
   ============================================================ */
import { Router } from "express";
import { db } from "../db.js";

const router = Router();

const pct = (v) => (v != null ? `${Math.round(v * 100)}%` : "—");

function tableJobs() {
  const rows = db.prepare("SELECT * FROM jobs ORDER BY created_at DESC").all();
  return {
    id: "jobs", name: "jobs", desc: "분석 작업 마스터", rows: rows.length,
    columns: ["job_id", "program", "file", "duration", "status", "block_cnt", "max_sev", "review"],
    data: rows.map((j) => [j.job_id, j.program || "—", j.file, j.dur_label || "—", j.status, j.block_cnt || 0, j.max_sev || "-", j.review]),
  };
}
function tableBlocks() {
  const rows = db.prepare("SELECT * FROM block_events ORDER BY job_id, t_sec").all();
  return {
    id: "block_events", name: "block_events", desc: "금칙 검출 이벤트", rows: rows.length,
    columns: ["event_id", "job_id", "tc", "category", "severity", "confidence", "action"],
    data: rows.map((b) => [b.event_id, b.job_id, b.tc, b.category, "Lv." + b.severity, pct(b.confidence), b.action]),
  };
}
function tableCaptions() {
  const rows = db.prepare("SELECT * FROM captions ORDER BY job_id, idx").all();
  return {
    id: "captions", name: "captions", desc: "자막 큐 (STT + 교정)", rows: rows.length,
    columns: ["cue_id", "job_id", "tc_in", "tc_out", "text", "corrected", "conf"],
    data: rows.map((c) => [c.cue_id, c.job_id, c.tc_in, c.tc_out, c.text, c.corrected ? "Y" : "N", pct(c.conf)]),
  };
}
function tableScenes() {
  const rows = db.prepare("SELECT * FROM scene_metadata ORDER BY job_id, t_sec").all();
  return {
    id: "scene_metadata", name: "scene_metadata", desc: "장면 메타데이터 (의미 색인)", rows: rows.length,
    columns: ["scene_id", "job_id", "tc", "tags", "vector_dim", "desc"],
    data: rows.map((s) => [s.scene_id, s.job_id, s.tc, s.tags, "—", s.descr]),
  };
}
function tableLoudness() {
  const rows = db.prepare("SELECT * FROM loudness_samples ORDER BY job_id, t_sec LIMIT 500").all();
  return {
    id: "loudness_samples", name: "loudness_samples", desc: "라우드니스 시계열 샘플", rows: db.prepare("SELECT COUNT(*) n FROM loudness_samples").get().n,
    columns: ["sample_id", "job_id", "t_sec", "momentary_lkfs", "gate"],
    data: rows.map((s, i) => ["L" + String(i + 1).padStart(4, "0"), s.job_id, s.t_sec?.toFixed(1), s.momentary_lkfs?.toFixed(1), s.gate]),
  };
}

router.get("/", (_req, res) => {
  res.json({ tables: [tableJobs(), tableBlocks(), tableCaptions(), tableScenes(), tableLoudness()] });
});

export default router;

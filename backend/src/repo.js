/* ============================================================
   DB 접근 계층 — 잡 CRUD / 단계 결과 저장 / 목록·통계
   ============================================================ */
import { db, resetJobSearch } from "./db.js";
import { durLabel } from "./util/tc.js";

export function createJob(j) {
  db.prepare(`INSERT INTO jobs
    (job_id, program, dept, file, src_path, out_dir, container, codec, resolution, fps,
     duration, dur_label, size, size_bytes, audio_layout, status, progress, review, created_at, updated_at)
    VALUES (@job_id,@program,@dept,@file,@src_path,@out_dir,@container,@codec,@resolution,@fps,
     @duration,@dur_label,@size,@size_bytes,@audio_layout,@status,@progress,@review,
     datetime('now','localtime'), datetime('now','localtime'))`).run({
    program: null, dept: null, container: null, codec: null, resolution: null, fps: 0,
    duration: 0, dur_label: null, size: null, size_bytes: 0, audio_layout: null,
    status: "대기", progress: 0, review: "미검수", out_dir: null, src_path: null, ...j,
  });
  return getJob(j.job_id);
}

export function updateJob(jobId, fields) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  const set = keys.map((k) => `${k} = @${k}`).join(", ");
  db.prepare(`UPDATE jobs SET ${set}, updated_at = datetime('now','localtime') WHERE job_id = @job_id`)
    .run({ ...fields, job_id: jobId });
}

export function getJob(jobId) {
  return db.prepare("SELECT * FROM jobs WHERE job_id = ?").get(jobId);
}

export function listJobs() {
  return db.prepare("SELECT * FROM jobs ORDER BY created_at DESC").all();
}

export function jobStats() {
  const jobs = listJobs();
  const today = new Date().toISOString().slice(0, 10);
  const blockTotal = db.prepare("SELECT COUNT(*) n FROM block_events").get().n;
  return {
    today: jobs.filter((j) => (j.created_at || "").slice(0, 10) === today).length,
    processing: jobs.filter((j) => j.status === "처리중").length,
    queued: jobs.filter((j) => j.status === "대기").length,
    done: jobs.filter((j) => j.status === "완료").length,
    error: jobs.filter((j) => j.status === "오류").length,
    blockTotal,
    pendingReview: jobs.filter((j) => j.review === "검수중" || j.review === "반려" || j.review === "미검수").length,
    storageTB: +(jobs.reduce((a, j) => a + (j.size_bytes || 0), 0) / 1e12).toFixed(2),
    storageCapTB: 4.0,
  };
}

/* ---- 단계 결과 저장 ---- */
export function saveTechnical(jobId, tech) {
  db.prepare("DELETE FROM tech_findings WHERE job_id = ?").run(jobId);
  db.prepare("DELETE FROM loudness_samples WHERE job_id = ?").run(jobId);
  db.prepare("DELETE FROM audio_channels WHERE job_id = ?").run(jobId);
  const fi = db.prepare("INSERT INTO tech_findings (job_id,kind,start,end,status,note) VALUES (?,?,?,?,?,?)");
  for (const f of tech.findings || []) fi.run(jobId, f.kind, f.start, f.end, f.status || "warn", f.note || null);
  const ls = db.prepare("INSERT INTO loudness_samples (job_id,t_sec,momentary_lkfs,gate) VALUES (?,?,?,?)");
  for (const s of tech.loudnessSamples || []) ls.run(jobId, s.t, s.v, s.v < -50 ? "silent" : "active");
  const ac = db.prepare("INSERT INTO audio_channels (job_id,ch,role,peak,status) VALUES (?,?,?,?,?)");
  for (const a of tech.audio || []) ac.run(jobId, a.ch, a.role, a.peak, a.status);
  if (tech.summary) updateJob(jobId, { loud_status: tech.summary.loudStatus || "—" });
}

export function saveCaptions(jobId, caps) {
  db.prepare("DELETE FROM captions WHERE job_id = ?").run(jobId);
  const ins = db.prepare(`INSERT INTO captions
    (cue_id,job_id,idx,t_in,t_out,tc_in,tc_out,raw,text,corrected,conf)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  caps.forEach((c, i) => ins.run(
    `${jobId}_C${String(i + 1).padStart(3, "0")}`, jobId, i + 1,
    c.start, c.end, c.tcStart, c.tcEnd, c.raw, c.text, c.corrected ? 1 : 0, c.conf,
  ));
  updateJob(jobId, { cap_cnt: caps.length });
}

export function saveScenes(jobId, scenes) {
  db.prepare("DELETE FROM scene_metadata WHERE job_id = ?").run(jobId);
  const ins = db.prepare(`INSERT INTO scene_metadata
    (scene_id,job_id,t_sec,tc,tags,descr,frame_path) VALUES (?,?,?,?,?,?,?)`);
  scenes.forEach((s, i) => ins.run(
    `${jobId}_SC${String(i + 1).padStart(2, "0")}`, jobId, s.t, s.tc,
    (s.tags || []).join(", "), s.desc, s.framePath || null,
  ));
}

export function saveBlocks(jobId, blocks) {
  db.prepare("DELETE FROM block_events WHERE job_id = ?").run(jobId);
  const ins = db.prepare(`INSERT INTO block_events
    (event_id,job_id,t_sec,tc,category,severity,confidence,action,reason,label,frame_path)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  blocks.forEach((b, i) => ins.run(
    `${jobId}_BLK${String(i + 1).padStart(2, "0")}`, jobId, b.t, b.tc,
    b.category, b.severity, b.confidence, b.action, b.reason, b.label, b.framePath || null,
  ));
  const maxSev = blocks.reduce((m, b) => Math.max(m, b.severity), 0);
  updateJob(jobId, { block_cnt: blocks.length, max_sev: maxSev });
}

export function getMeta(jobId) {
  const row = db.prepare("SELECT stage_json FROM jobs WHERE job_id = ?").get(jobId);
  try { return row?.stage_json ? JSON.parse(row.stage_json) : {}; } catch { return {}; }
}

export function mergeMeta(jobId, patch) {
  const cur = getMeta(jobId);
  const next = { ...cur, ...patch };
  db.prepare("UPDATE jobs SET stage_json = ? WHERE job_id = ?").run(JSON.stringify(next), jobId);
}

export function deleteJob(jobId) {
  resetJobSearch(jobId);
  db.prepare("DELETE FROM jobs WHERE job_id = ?").run(jobId); // CASCADE 자식 삭제
}

export { durLabel };

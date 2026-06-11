/* ============================================================
   직렬화 — DB 행을 프런트(window.DATA) 형태로 조립
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { db } from "./db.js";
import * as repo from "./repo.js";
import { tc, clock } from "./util/tc.js";

export function toJob(r) {
  if (!r) return null;
  return {
    id: r.job_id,
    program: r.program || "—",
    dept: r.dept || "",
    file: r.file,
    date: r.created_at,
    dur: r.duration,
    durLabel: r.dur_label || "0:00",
    size: r.size || "—",
    status: r.status,
    progress: r.progress || 0,
    block: r.block_cnt || 0,
    maxSev: r.max_sev || 0,
    cap: r.cap_cnt || 0,
    loud: r.loud_status || "—",
    review: r.review || "미검수",
    error: r.error || undefined,
    detailed: true,
  };
}

const OUT_KIND = { ".srt": "srt", ".smi": "smi", ".json": "json", ".csv": "report", ".pdf": "report" };

function listOutputs(job) {
  const dir = job.out_dir;
  if (!dir || !fs.existsSync(dir)) return [];
  const wanted = [];
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) continue;
    if (/^_/.test(f)) continue; // 내부 임시 파일 제외
    const ext = path.extname(f).toLowerCase();
    const typeMap = { ".srt": "자막", ".smi": "자막", ".json": "메타데이터", ".csv": "금칙 리포트", ".pdf": "금칙 리포트" };
    wanted.push({ name: f, type: typeMap[ext] || "산출물", size: humanSize(fs.statSync(full).size), kind: OUT_KIND[ext] || "json" });
  }
  return wanted;
}

function humanSize(b) {
  if (!b) return "—";
  const u = ["B", "KB", "MB", "GB"]; let i = 0, n = b;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${u[i]}`;
}

export function assembleReport(jobId) {
  const r = repo.getJob(jobId);
  if (!r) return null;
  const meta = repo.getMeta(jobId);
  const fps = r.fps || 29.97;

  const caps = db.prepare("SELECT * FROM captions WHERE job_id = ? ORDER BY idx").all(jobId).map((c) => ({
    idx: c.idx, start: c.t_in, end: c.t_out, raw: c.raw, text: c.text,
    corrected: !!c.corrected, conf: c.conf, tcStart: c.tc_in, tcEnd: c.tc_out,
  }));

  const scenes = db.prepare("SELECT * FROM scene_metadata WHERE job_id = ? ORDER BY t_sec").all(jobId).map((s) => ({
    t: s.t_sec, tags: (s.tags || "").split(", ").filter(Boolean), desc: s.descr,
    tc: s.tc, clock: clock(s.t_sec),
  }));

  const block = db.prepare("SELECT * FROM block_events WHERE job_id = ? ORDER BY t_sec").all(jobId).map((b) => ({
    id: b.event_id.split("_").pop(), t: b.t_sec, sev: b.severity, cat: b.category,
    label: b.label, reason: b.reason, action: b.action, conf: b.confidence,
    tc: b.tc, clock: clock(b.t_sec),
  }));

  const tf = db.prepare("SELECT * FROM tech_findings WHERE job_id = ?").all(jobId);
  const blacks = tf.filter((f) => f.kind === "black").map((f) => ({ start: f.start, end: f.end, type: "블랙 구간", status: f.status, note: f.note }));
  const freezes = tf.filter((f) => f.kind === "freeze").map((f) => ({ start: f.start, end: f.end, type: "프리즈 의심", status: f.status, note: f.note }));
  const audio = db.prepare("SELECT * FROM audio_channels WHERE job_id = ?").all(jobId).map((a) => ({ ch: a.ch, role: a.role, peak: a.peak, status: a.status }));
  const series = db.prepare("SELECT t_sec, momentary_lkfs FROM loudness_samples WHERE job_id = ? ORDER BY t_sec").all(jobId).map((s) => ({ t: s.t_sec, v: s.momentary_lkfs }));

  const loud = meta.loudness || {};
  const techQC = {
    summary: meta.techSummary || { status: "ok", pass: 0, warn: 0, fail: 0 },
    loudness: {
      targetLKFS: loud.targetLKFS ?? -24,
      integratedLKFS: loud.integratedLKFS ?? null,
      truePeakDBTP: loud.truePeakDBTP ?? null,
      lra: loud.lra ?? null,
      tolerance: loud.tolerance ?? 2,
      status: loud.status || "ok",
      series,
    },
    audio,
    blacks,
    freezes,
    checks: meta.checks || [],
  };

  const byLevel = [1, 2, 3, 4, 5].map((lv) => ({ lv, count: block.filter((b) => b.sev === lv).length }));
  const blockMeta = meta.blockMeta
    ? { ...meta.blockMeta, byLevel }
    : { interval: 1, framesScanned: 0, flagged: block.length, byLevel };

  return {
    DURATION: r.duration,
    source: {
      file: r.file, id: r.job_id, container: r.container, codec: r.codec,
      resolution: r.resolution, scan: "", fps: String(r.fps || ""), duration: r.duration,
      durationLabel: r.dur_label, size: r.size, audioLayout: r.audio_layout, ingest: r.created_at,
    },
    techQC,
    captions: caps,
    captionsMeta: meta.captionsMeta || { engine: "—", cues: caps.length, corrected: caps.filter((c) => c.corrected).length, avgConf: 0, formats: ["SRT", "SMI"] },
    block,
    blockMeta,
    sceneTags: scenes,
    searchMeta: meta.searchMeta || { keywordIndex: caps.length + scenes.length, vectors: 0, archivePath: `/output/${path.basename(r.out_dir || "")}/` },
    outputs: listOutputs(r),
  };
}

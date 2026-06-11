/* ============================================================
   SQLite 초기화 / 스키마 — better-sqlite3
   메타 + FTS5 키워드 색인 + 임베딩(BLOB) 벡터 저장
   ============================================================ */
import { DatabaseSync } from "node:sqlite";
import { DB_PATH } from "./config.js";

export const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS jobs (
  job_id      TEXT PRIMARY KEY,
  program     TEXT,
  dept        TEXT,
  file        TEXT NOT NULL,
  src_path    TEXT,
  out_dir     TEXT,
  container   TEXT,
  codec       TEXT,
  resolution  TEXT,
  fps         REAL,
  duration    REAL DEFAULT 0,
  dur_label   TEXT,
  size        TEXT,
  size_bytes  INTEGER,
  audio_layout TEXT,
  subtitle_source TEXT,            -- embedded | stt
  status      TEXT DEFAULT '대기', -- 대기 | 처리중 | 완료 | 오류
  progress    REAL DEFAULT 0,
  stage_json  TEXT,                -- 단계별 진행 상태 JSON
  block_cnt   INTEGER DEFAULT 0,
  max_sev     INTEGER DEFAULT 0,
  cap_cnt     INTEGER DEFAULT 0,
  loud_status TEXT DEFAULT '—',
  review      TEXT DEFAULT '미검수', -- 미검수 | 검수중 | 승인 | 반려
  error       TEXT,
  created_at  TEXT DEFAULT (datetime('now','localtime')),
  updated_at  TEXT
);

CREATE TABLE IF NOT EXISTS tech_findings (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id  TEXT NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
  kind    TEXT,            -- black | freeze | silence | clip
  start   REAL,
  end     REAL,
  status  TEXT,            -- ok | warn | fail
  note    TEXT
);

CREATE TABLE IF NOT EXISTS loudness_samples (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id        TEXT NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
  t_sec         REAL,
  momentary_lkfs REAL,
  gate          TEXT             -- active | silent
);

CREATE TABLE IF NOT EXISTS audio_channels (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
  ch     TEXT,
  role   TEXT,
  peak   REAL,
  status TEXT
);

CREATE TABLE IF NOT EXISTS captions (
  cue_id    TEXT PRIMARY KEY,
  job_id    TEXT NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
  idx       INTEGER,
  t_in      REAL,
  t_out     REAL,
  tc_in     TEXT,
  tc_out    TEXT,
  raw       TEXT,
  text      TEXT,
  corrected INTEGER DEFAULT 0,
  conf      REAL
);

CREATE TABLE IF NOT EXISTS scene_metadata (
  scene_id   TEXT PRIMARY KEY,
  job_id     TEXT NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
  t_sec      REAL,
  tc         TEXT,
  tags       TEXT,            -- comma-joined
  descr      TEXT,
  frame_path TEXT
);

CREATE TABLE IF NOT EXISTS block_events (
  event_id   TEXT PRIMARY KEY,
  job_id     TEXT NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
  t_sec      REAL,
  tc         TEXT,
  category   TEXT,
  severity   INTEGER,
  confidence REAL,
  action     TEXT,
  reason     TEXT,
  label      TEXT,
  frame_path TEXT
);

CREATE TABLE IF NOT EXISTS embeddings (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id   TEXT NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
  ref_type TEXT,             -- caption | scene | block
  ref_id   TEXT,
  t_sec    REAL,
  text     TEXT,
  dim      INTEGER,
  vector   BLOB
);

CREATE INDEX IF NOT EXISTS idx_block_job ON block_events(job_id);
CREATE INDEX IF NOT EXISTS idx_cap_job   ON captions(job_id);
CREATE INDEX IF NOT EXISTS idx_scene_job ON scene_metadata(job_id);
CREATE INDEX IF NOT EXISTS idx_emb_job   ON embeddings(job_id);
`);

// FTS5 키워드 색인 (없으면 생성)
export let hasFTS5 = false;
try {
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS search_fts USING fts5(
      ref_id UNINDEXED, job_id UNINDEXED, type UNINDEXED,
      t_sec UNINDEXED, content
    );
  `);
  hasFTS5 = true;
} catch (e) {
  // FTS5 미탑재 빌드면 LIKE 폴백 사용
  console.warn("[db] FTS5 미지원 — LIKE 폴백 사용:", e.message);
}

export function resetJobSearch(jobId) {
  db.prepare("DELETE FROM embeddings WHERE job_id = ?").run(jobId);
  if (hasFTS5) db.prepare("DELETE FROM search_fts WHERE job_id = ?").run(jobId);
}

export default db;

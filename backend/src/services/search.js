/* ============================================================
   검색 — hybrid / keyword / vector / filter (크로스 영상)
   결과: 장면/자막/금칙 + 출처(keyword|vector|both) + 이유
   ============================================================ */
import { db, hasFTS5 } from "../db.js";
import { embed } from "./openai.js";
import { tc, clock } from "../util/tc.js";

const TYPE_KO = { caption: "자막", scene: "장면", block: "금칙" };

function cosine(a, b) {
  if (a.length !== b.length) return -1;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

function jobsMap() {
  const m = new Map();
  for (const j of db.prepare("SELECT job_id, file, program FROM jobs").all()) m.set(j.job_id, j);
  return m;
}

function sevFor(jobId, t) {
  const b = db.prepare("SELECT severity FROM block_events WHERE job_id=? AND ABS(t_sec-?)<0.9 ORDER BY ABS(t_sec-?) LIMIT 1").get(jobId, t, t);
  return b?.severity || 0;
}

function enrich(row, source, reason, score, jm) {
  const j = jm.get(row.job_id);
  const type = TYPE_KO[row.ref_type] || row.ref_type;
  return {
    id: row.ref_id, jobId: row.job_id, t: row.t_sec, type,
    text: row.text, tags: [], sev: row.ref_type === "block" ? sevFor(row.job_id, row.t_sec) : 0,
    tc: tc(row.t_sec), clock: clock(row.t_sec),
    file: j?.file || "", program: j?.program || "",
    source, reason, score: +score.toFixed(3),
  };
}

function keywordRows(query, limit = 80) {
  if (hasFTS5) {
    try {
      const q = query.trim().split(/\s+/).map((w) => `"${w.replace(/"/g, "")}"`).join(" OR ");
      return db.prepare(
        `SELECT ref_id, job_id, type AS ref_type, t_sec, content AS text, bm25(search_fts) AS rank
         FROM search_fts WHERE search_fts MATCH ? ORDER BY rank LIMIT ?`).all(q, limit);
    } catch { /* fall through */ }
  }
  const like = `%${query}%`;
  return db.prepare(
    `SELECT ref_id, job_id, type AS ref_type, t_sec, content AS text, 0 AS rank
     FROM search_fts WHERE content LIKE ? LIMIT ?`).all(like, limit);
}

function allEmbeddings() {
  return db.prepare("SELECT job_id, ref_type, ref_id, t_sec, text, dim, vector FROM embeddings").all();
}

export async function searchArchive({ query = "", mode = "hybrid", type = "전체", program = "전체", limit = 40 }) {
  const jm = jobsMap();
  query = (query || "").trim();
  const passFilter = (r) => {
    const tk = TYPE_KO[r.ref_type] || r.ref_type;
    return (type === "전체" || tk === type) && (program === "전체" || jm.get(r.job_id)?.program === program);
  };

  // 필터 전용 (질의 없음) — 최근 색인 항목
  if (!query) {
    const rows = allEmbeddings().filter(passFilter);
    rows.sort((a, b) => sevFor(b.job_id, b.t_sec) - sevFor(a.job_id, a.t_sec));
    return rows.slice(0, limit).map((r) => enrich(r, "filter", "필터 결과", 0, jm));
  }

  const out = new Map(); // ref_id -> {row, kw, vec}

  // 키워드
  if (mode === "keyword" || mode === "hybrid") {
    const rows = keywordRows(query).filter(passFilter);
    const n = rows.length || 1;
    rows.forEach((r, i) => out.set(r.ref_id, { row: r, kw: 1 - i / n, vec: 0 }));
  }

  // 벡터(의미)
  if (mode === "vector" || mode === "hybrid") {
    const [qv] = await embed(query);
    const rows = allEmbeddings().filter(passFilter);
    const scored = [];
    for (const r of rows) {
      const buf = r.vector; // Uint8Array
      const vec = new Float32Array(buf.buffer, buf.byteOffset, r.dim);
      const s = cosine(qv, vec);
      if (s > 0.15) scored.push({ r, s });
    }
    scored.sort((a, b) => b.s - a.s);
    scored.slice(0, 60).forEach(({ r, s }) => {
      const e = out.get(r.ref_id) || { row: r, kw: 0, vec: 0 };
      e.vec = s; out.set(r.ref_id, e);
    });
  }

  const results = [...out.values()].map(({ row, kw, vec }) => {
    const source = kw > 0 && vec > 0 ? "both" : kw > 0 ? "keyword" : "vector";
    const reason = source === "both" ? "키워드 + 의미 일치" : source === "keyword" ? "키워드 일치" : "의미 유사";
    const score = mode === "keyword" ? kw : mode === "vector" ? vec : 0.45 * kw + 0.55 * vec;
    return enrich(row, source, reason, score, jm);
  });
  results.sort((a, b) => b.score - a.score || b.sev - a.sev);
  return results.slice(0, limit);
}

export function searchStats() {
  const vectors = db.prepare("SELECT COUNT(*) n FROM embeddings").get().n;
  const dim = db.prepare("SELECT dim FROM embeddings LIMIT 1").get()?.dim || 0;
  const videos = db.prepare("SELECT COUNT(DISTINCT job_id) n FROM embeddings").get().n;
  return { vectors, dim, videos };
}

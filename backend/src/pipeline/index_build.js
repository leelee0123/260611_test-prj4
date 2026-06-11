/* ============================================================
   색인 — 키워드(FTS5) + 임베딩 벡터
   ============================================================ */
import { db, hasFTS5, resetJobSearch } from "../db.js";
import { embed } from "../services/openai.js";

export async function buildIndex(job, ctx, onStep) {
  const jobId = job.job_id;
  resetJobSearch(jobId);

  const items = [];
  (ctx.captions || []).forEach((c, i) => items.push({ ref_id: `${jobId}_C${i + 1}`, type: "caption", t: c.start, content: c.text }));
  (ctx.scenes || []).forEach((s, i) => items.push({ ref_id: `${jobId}_SC${i + 1}`, type: "scene", t: s.t, content: `${s.desc} ${(s.tags || []).join(" ")}`.trim() }));
  (ctx.blocks || []).forEach((b, i) => items.push({ ref_id: `${jobId}_BLK${i + 1}`, type: "block", t: b.t, content: `${b.category} ${b.label} ${b.reason}`.trim() }));

  const valid = items.filter((it) => it.content && it.content.trim());
  if (!valid.length) return { keywordIndex: 0, vectors: 0 };

  onStep?.("키워드 역색인");
  if (hasFTS5) {
    const ins = db.prepare("INSERT INTO search_fts (ref_id,job_id,type,t_sec,content) VALUES (?,?,?,?,?)");
    for (const it of valid) ins.run(it.ref_id, jobId, it.type, it.t, it.content);
  }

  onStep?.("의미 임베딩 생성");
  const vecs = await embed(valid.map((it) => it.content));
  const ins2 = db.prepare("INSERT INTO embeddings (job_id,ref_type,ref_id,t_sec,text,dim,vector) VALUES (?,?,?,?,?,?,?)");
  vecs.forEach((v, i) => {
    const it = valid[i];
    ins2.run(jobId, it.type, it.ref_id, it.t, it.content, v.length, Buffer.from(v.buffer, v.byteOffset, v.byteLength));
  });

  return { keywordIndex: hasFTS5 ? valid.length : 0, vectors: vecs.length };
}

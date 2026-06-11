/* ============================================================
   백엔드 API 클라이언트 — 미기동 시 호출부에서 목업 폴백
   ============================================================ */
const J = (r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)));

export const api = {
  health: () => fetch("/api/health").then(J),
  jobs: () => fetch("/api/jobs").then(J),
  job: (id) => fetch(`/api/jobs/${id}`).then(J),
  deleteJob: (id) => fetch(`/api/jobs/${id}`, { method: "DELETE" }).then(J),
  setReview: (id, review) => fetch(`/api/jobs/${id}/review`, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ review }),
  }).then(J),

  samples: () => fetch("/api/upload/samples").then(J),
  uploadSamples: (names) => fetch("/api/upload/sample", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ names }),
  }).then(J),
  uploadFiles: (files) => {
    const fd = new FormData();
    for (const f of files) fd.append("video", f);
    return fetch("/api/upload", { method: "POST", body: fd }).then(J);
  },

  // 미디어 URL
  videoUrl: (id) => `/api/jobs/${id}/video`,
  frameUrl: (id, t) => `/api/jobs/${id}/frame?t=${encodeURIComponent((t || 0).toFixed ? t.toFixed(1) : t)}`,

  search: (params) => fetch("/api/search?" + new URLSearchParams(params)).then(J),
  programs: () => fetch("/api/search/programs").then(J),
  db: () => fetch("/api/db").then(J),
  eval: () => fetch("/api/eval").then(J),

  // SSE 진행률 구독 — 반환된 EventSource는 호출부에서 close()
  subscribe: (jobId, onMsg) => {
    const es = new EventSource(`/events/${jobId}`);
    es.onmessage = (e) => { try { onMsg(JSON.parse(e.data)); } catch { /* keepalive */ } };
    return es;
  },
};

// 백엔드 가용 여부 (1회 점검)
export async function checkBackend() {
  try { await api.health(); return true; } catch { return false; }
}

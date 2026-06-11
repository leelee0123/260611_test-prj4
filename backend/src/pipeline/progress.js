/* ============================================================
   진행률 SSE 허브 — 잡별 단계 진행 상태를 실시간 스트리밍
   ============================================================ */
const channels = new Map(); // jobId -> Set<res>
const lastState = new Map(); // jobId -> snapshot object

export function publish(jobId, event) {
  lastState.set(jobId, { ...(lastState.get(jobId) || {}), ...event, jobId, ts: Date.now() });
  const set = channels.get(jobId);
  if (!set) return;
  const payload = `data: ${JSON.stringify(lastState.get(jobId))}\n\n`;
  for (const res of set) {
    try { res.write(payload); } catch { /* 닫힌 연결 무시 */ }
  }
}

export function getState(jobId) {
  return lastState.get(jobId) || null;
}

export function clearState(jobId) {
  lastState.delete(jobId);
  channels.delete(jobId);
}

// GET /events/:jobId
export function eventsHandler(req, res) {
  const { jobId } = req.params;
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write(": connected\n\n");

  // 현재 스냅샷 즉시 전송
  const snap = lastState.get(jobId);
  if (snap) res.write(`data: ${JSON.stringify(snap)}\n\n`);

  let set = channels.get(jobId);
  if (!set) { set = new Set(); channels.set(jobId, set); }
  set.add(res);

  const ka = setInterval(() => { try { res.write(": ka\n\n"); } catch {} }, 15000);

  req.on("close", () => {
    clearInterval(ka);
    set.delete(res);
    if (set.size === 0) channels.delete(jobId);
  });
}

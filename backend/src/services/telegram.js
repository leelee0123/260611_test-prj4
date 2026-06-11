/* ============================================================
   텔레그램 알림 — 처리 완료 요약 전송 (M5에서 메시지 강화)
   토큰 없으면 no-op
   ============================================================ */
import { MOCK_TELEGRAM, TELEGRAM_TOKEN, TELEGRAM_CHAT_ID } from "../config.js";

export async function sendMessage(text) {
  if (MOCK_TELEGRAM) { console.log("[telegram:no-op]", text.split("\n")[0]); return false; }
  try {
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text, parse_mode: "HTML" }),
    });
    return res.ok;
  } catch (e) {
    console.warn("[telegram] 전송 실패:", e.message);
    return false;
  }
}

export async function notifyComplete(job) {
  if (!job) return false;
  const lines = [
    `✅ <b>분석 완료</b> — ${job.file}`,
    `프로그램: ${job.program || "—"} · 길이 ${job.dur_label || "—"}`,
    `금칙 ${job.block_cnt || 0}건 (최고 Lv.${job.max_sev || 0}) · 자막 ${job.cap_cnt || 0}큐`,
  ];
  return sendMessage(lines.join("\n"));
}

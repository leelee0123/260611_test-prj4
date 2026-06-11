/* ============================================================
   자막 포맷 — SRT 파싱 / SRT·SMI 생성
   ============================================================ */
function srtTime(sec) {
  sec = Math.max(0, sec);
  const ms = Math.round((sec % 1) * 1000);
  const s = Math.floor(sec) % 60;
  const m = Math.floor(sec / 60) % 60;
  const h = Math.floor(sec / 3600);
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(ms, 3)}`;
}

export function parseSRT(text) {
  const blocks = text.replace(/\r/g, "").split(/\n\n+/);
  const out = [];
  for (const b of blocks) {
    const lines = b.split("\n").filter(Boolean);
    const tl = lines.find((l) => /-->/.test(l));
    if (!tl) continue;
    const m = tl.match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
    if (!m) continue;
    const start = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
    const end = +m[5] * 3600 + +m[6] * 60 + +m[7] + +m[8] / 1000;
    const text = lines.slice(lines.indexOf(tl) + 1).join(" ").trim();
    if (text) out.push({ start, end, text });
  }
  return out;
}

export function toSRT(caps) {
  return caps.map((c, i) =>
    `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join("\n");
}

export function toSMI(caps) {
  const body = caps.map((c) =>
    `<SYNC Start=${Math.round(c.start * 1000)}><P Class=KRCC>${escapeHtml(c.text)}\n<SYNC Start=${Math.round(c.end * 1000)}><P Class=KRCC>&nbsp;`).join("\n");
  return `<SAMI>\n<HEAD>\n<TITLE>자막</TITLE>\n<STYLE TYPE="text/css"><!--\nP { font-family:sans-serif; color:white; }\n.KRCC { Name:Korean; lang:ko-KR; }\n--></STYLE>\n</HEAD>\n<BODY>\n${body}\n</BODY>\n</SAMI>`;
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

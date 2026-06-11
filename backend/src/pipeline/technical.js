/* ============================================================
   기술 검토 — 무음 / 블랙 / 프리즈 / 클리핑 + 라우드니스
   ============================================================ */
import * as ff from "../services/ffmpeg.js";

const TARGET_LKFS = -24.0; // KS X / ATSC A/85 (국내)
const TOLERANCE = 2.0;
const ROLE_BY_INDEX = ["Main L", "Main R", "MnE L", "MnE R", "내레이션", "현장음", "보조", "예비"];

export async function runTechnical(job, onStep) {
  const file = job.src_path;
  onStep?.("스트림 분석");

  const [blacks, freezes, silences, loud, peaks] = await Promise.all([
    ff.detectBlack(file).catch(() => []),
    ff.detectFreeze(file).catch(() => []),
    ff.detectSilence(file).catch(() => []),
    ff.loudness(file).catch(() => ({ series: [], integratedLKFS: null, truePeakDBTP: null, lra: null })),
    ff.audioPeaks(file).catch(() => []),
  ]);
  onStep?.("라우드니스 측정");

  const findings = [];
  for (const b of blacks) findings.push({ kind: "black", start: b.start, end: b.end, status: b.end - b.start > 0.5 ? "warn" : "ok", note: `${(b.end - b.start).toFixed(1)}s 블랙` });
  for (const f of freezes) findings.push({ kind: "freeze", start: f.start, end: f.end, status: "warn", note: `${(f.end - f.start).toFixed(1)}s 정지` });
  for (const s of silences) findings.push({ kind: "silence", start: s.start, end: s.end, status: s.end - s.start > 3 ? "warn" : "ok", note: `${(s.end - s.start).toFixed(1)}s 무음` });

  // 클리핑: 피크가 -0.5dB 초과한 채널
  peaks.forEach((p, i) => {
    if (p > -0.5) findings.push({ kind: "clip", start: 0, end: job.duration || 0, status: "warn", note: `CH${i + 1} 피크 ${p.toFixed(1)}dB 클리핑 근접` });
  });

  const integ = loud.integratedLKFS;
  const dev = integ != null ? +(integ - TARGET_LKFS).toFixed(1) : null;
  const loudStatus = integ != null && Math.abs(dev) > TOLERANCE ? "warn" : integ != null ? "ok" : "—";

  const audio = (job._audioCount ? Array.from({ length: job._audioCount }) : peaks).map((_, i) => {
    const peak = peaks[i] != null ? +peaks[i].toFixed(1) : -90;
    return {
      ch: `CH${i + 1}`,
      role: ROLE_BY_INDEX[i] || `CH${i + 1}`,
      peak,
      status: peak <= -85 ? "mute" : peak > -1 ? "warn" : "ok",
    };
  });

  const checks = [
    { label: "비디오 코덱", value: job.codec || "—", status: "ok" },
    { label: "해상도 / 스캔", value: job.resolution || "—", status: "ok" },
    { label: "프레임레이트", value: job.fps ? `${job.fps} fps` : "—", status: "ok" },
    { label: "통합 라우드니스", value: integ != null ? `${integ} LKFS` : "측정 불가", status: loudStatus === "warn" ? "warn" : "ok" },
    { label: "트루피크", value: loud.truePeakDBTP != null ? `${loud.truePeakDBTP} dBTP` : "—", status: loud.truePeakDBTP != null && loud.truePeakDBTP > -1 ? "warn" : "ok" },
    { label: "오디오 채널", value: `${audio.length}ch`, status: "ok" },
    { label: "블랙 구간", value: `${blacks.length}건`, status: blacks.some((b) => b.end - b.start > 0.5) ? "warn" : "ok" },
    { label: "무음 구간", value: `${silences.length}건`, status: silences.length > 3 ? "warn" : "ok" },
  ];

  const warn = findings.filter((f) => f.status === "warn").length + (loudStatus === "warn" ? 1 : 0);

  return {
    findings,
    audio,
    loudnessSamples: loud.series,
    loudness: {
      targetLKFS: TARGET_LKFS,
      integratedLKFS: integ,
      truePeakDBTP: loud.truePeakDBTP,
      lra: loud.lra,
      tolerance: TOLERANCE,
      status: loudStatus,
    },
    checks,
    summary: { loudStatus, pass: checks.filter((c) => c.status === "ok").length, warn, fail: 0 },
  };
}

/* ============================================================
   FFmpeg / ffprobe 래퍼 — 미디어 프로브 · 추출 · 검출
   ============================================================ */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function run(cmd, args, { capture = "stderr" } = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { windowsHide: true });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", (e) => resolve({ code: -1, out, err: String(e.message) }));
    p.on("close", (code) => resolve({ code, out, err }));
  });
}

export async function ffprobe(file) {
  const { out } = await run("ffprobe", [
    "-v", "error", "-show_format", "-show_streams", "-of", "json", file,
  ], { capture: "stdout" });
  let json = {};
  try { json = JSON.parse(out); } catch { json = {}; }
  const streams = json.streams || [];
  const v = streams.find((s) => s.codec_type === "video") || {};
  const audios = streams.filter((s) => s.codec_type === "audio");
  const subs = streams.filter((s) => s.codec_type === "subtitle");
  const fmt = json.format || {};
  const fpsParts = (v.avg_frame_rate || v.r_frame_rate || "0/1").split("/");
  const fps = fpsParts[1] && +fpsParts[1] ? +fpsParts[0] / +fpsParts[1] : 0;
  const duration = parseFloat(fmt.duration || v.duration || 0) || 0;
  return {
    duration,
    container: (fmt.format_name || "").split(",")[0],
    sizeBytes: parseInt(fmt.size || 0, 10) || 0,
    video: {
      codec: v.codec_name || "",
      width: v.width || 0,
      height: v.height || 0,
      fps: fps ? +fps.toFixed(2) : 0,
      scan: v.field_order && v.field_order !== "progressive" ? "interlaced" : "progressive",
    },
    audio: audios.map((a, i) => ({
      ch: `CH${i + 1}`,
      channels: a.channels || 0,
      codec: a.codec_name || "",
      sampleRate: a.sample_rate || "",
    })),
    audioCount: audios.length,
    hasSubtitle: subs.length > 0,
    raw: json,
  };
}

export async function extractAudio(file, outWav) {
  await run("ffmpeg", ["-y", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", outWav]);
  return fs.existsSync(outWav) ? outWav : null;
}

export async function extractFrame(file, t, outJpg) {
  await run("ffmpeg", ["-y", "-ss", String(t), "-i", file, "-frames:v", "1", "-q:v", "3", outJpg]);
  return fs.existsSync(outJpg) ? outJpg : null;
}

// interval(초) 간격으로 프레임 추출 → [{ t, path }]
export async function extractFramesAtInterval(file, interval, outDir, duration) {
  fs.mkdirSync(outDir, { recursive: true });
  const fpsExpr = `fps=1/${interval}`;
  const pattern = path.join(outDir, "frame_%05d.jpg");
  await run("ffmpeg", ["-y", "-i", file, "-vf", fpsExpr, "-q:v", "4", pattern]);
  const files = fs.readdirSync(outDir).filter((f) => /^frame_\d+\.jpg$/.test(f)).sort();
  return files.map((f, i) => ({ t: +(i * interval).toFixed(2), path: path.join(outDir, f) }));
}

// 내장 자막 추출 (있으면 SRT)
export async function extractEmbeddedSubs(file, outSrt) {
  const { code } = await run("ffmpeg", ["-y", "-i", file, "-map", "0:s:0", outSrt]);
  return code === 0 && fs.existsSync(outSrt) && fs.statSync(outSrt).size > 0 ? outSrt : null;
}

/* ---- 검출 필터 (stderr 파싱) ---- */
export async function detectBlack(file, minDur = 0.3) {
  const { err } = await run("ffmpeg", ["-i", file, "-vf", `blackdetect=d=${minDur}:pic_th=0.98`, "-an", "-f", "null", "-"]);
  const out = [];
  const re = /black_start:([\d.]+)[\s\S]*?black_end:([\d.]+)/g;
  let m;
  while ((m = re.exec(err))) out.push({ start: +m[1], end: +m[2] });
  return out;
}

export async function detectFreeze(file, minDur = 0.5) {
  const { err } = await run("ffmpeg", ["-i", file, "-vf", `freezedetect=n=-60dB:d=${minDur}`, "-map", "0:v:0", "-f", "null", "-"]);
  const out = [];
  const re = /freeze_start:\s*([\d.]+)[\s\S]*?freeze_end:\s*([\d.]+)/g;
  let m;
  while ((m = re.exec(err))) out.push({ start: +m[1], end: +m[2] });
  return out;
}

export async function detectSilence(file, noise = -50, minDur = 1.0) {
  const { err } = await run("ffmpeg", ["-i", file, "-af", `silencedetect=noise=${noise}dB:d=${minDur}`, "-f", "null", "-"]);
  const out = [];
  const re = /silence_start:\s*(-?[\d.]+)[\s\S]*?silence_end:\s*([\d.]+)/g;
  let m;
  while ((m = re.exec(err))) out.push({ start: Math.max(0, +m[1]), end: +m[2] });
  return out;
}

// 채널별 피크 레벨 (astats)
export async function audioPeaks(file) {
  const { err } = await run("ffmpeg", ["-i", file, "-af", "astats=metadata=0", "-f", "null", "-"]);
  const peaks = [];
  // "Channel: 1" 블록마다 "Peak level dB: -3.1"
  const blocks = err.split(/Channel:\s*\d+/).slice(1);
  for (const b of blocks) {
    const m = b.match(/Peak level dB:\s*(-?[\d.]+|-?inf)/i);
    if (m) peaks.push(m[1] === "-inf" || m[1] === "inf" ? -90 : +m[1]);
  }
  return peaks;
}

// 라우드니스 시계열(momentary) + 통합값 — ametadata=print로 프레임값 추출
export async function loudness(file, targetPoints = 120) {
  const { out, err } = await run("ffmpeg", [
    "-i", file,
    "-af", "ebur128=peak=true:metadata=1,ametadata=print:key=lavfi.r128.M:file=-",
    "-f", "null", "-",
  ]);
  const series = [];
  const re = /pts_time:([\d.]+)[\s\S]*?lavfi\.r128\.M=(-?[\d.]+)/g;
  let m;
  while ((m = re.exec(out))) series.push({ t: +(+m[1]).toFixed(2), v: +(+m[2]).toFixed(1) });

  // 통합/LRA/트루피크 (요약, stderr)
  const sumStart = Math.max(err.lastIndexOf("Integrated loudness:"), 0);
  const sum = err.slice(sumStart);
  const integ = (sum.match(/I:\s*(-?[\d.]+)\s*LUFS/) || [])[1];
  const lra = (sum.match(/LRA:\s*([\d.]+)\s*LU/) || [])[1];
  const tp = (err.match(/Peak:\s*(-?[\d.]+)\s*dBFS/) || [])[1];

  // 목표 포인트 수로 다운샘플
  let ds = series;
  if (series.length > targetPoints) {
    const step = series.length / targetPoints;
    ds = Array.from({ length: targetPoints }, (_, i) => series[Math.floor(i * step)]);
  }
  return {
    series: ds,
    integratedLKFS: integ != null ? +integ : null,
    truePeakDBTP: tp != null ? +tp : null,
    lra: lra != null ? +lra : null,
  };
}

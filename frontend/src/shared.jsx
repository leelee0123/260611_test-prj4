/* ============================================================
   공통 컴포넌트 / 아이콘
   window 로 노출 (다른 babel 스크립트와 공유)
   ============================================================ */
import React from "react";
const { useState, useEffect, useRef, useMemo, useCallback } = React;

/* ---- 간단한 선형 아이콘 ---- */
const ICONS = {
  upload: "M12 16V4M12 4l-4 4M12 4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2",
  film: "M4 4h16v16H4zM4 9h16M4 15h16M9 4v16M15 4v16",
  wave: "M3 12h2l2-6 3 12 3-9 2 5 2-2h4",
  caption: "M4 5h16v14H4zM7 10h4M7 14h6M14 10h3",
  shield: "M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
  play: "M8 5v14l11-7z",
  pause: "M7 5h3v14H7zM14 5h3v14h-3z",
  check: "M5 12l4 4L19 6",
  warn: "M12 3l9 16H3zM12 10v4M12 17v.5",
  x: "M6 6l12 12M18 6L6 18",
  download: "M12 4v10m0 0l-4-4m4 4l4-4M5 19h14",
  json: "M8 4c-2 0-3 1-3 3v2c0 1-1 1.5-2 1.5 1 0 2 .5 2 1.5v2c0 2 1 3 3 3M16 4c2 0 3 1 3 3v2c0 1 1 1.5 2 1.5-1 0-2 .5-2 1.5v2c0 2-1 3-3 3",
  clock: "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  chevron: "M9 6l6 6-6 6",
  dot: "",
  cpu: "M6 6h12v12H6zM9 9h6v6H9M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3",
  list: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  archive: "M3 7h18v3H3zM5 10v10h14V10M9 14h6",
  reset: "M4 12a8 8 0 108-8 8 8 0 00-6 2.7L4 9M4 4v5h5",
  home: "M4 11l8-7 8 7M6 9.5V20h12V9.5",
  db: "M12 3c4 0 7 1.3 7 3s-3 3-7 3-7-1.3-7-3 3-3 7-3zM5 6v12c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3 3 7 3s7-1.3 7-3",
  chart: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-7",
  gauge: "M12 13l4-4M5.6 18a9 9 0 1112.8 0M12 13a1.5 1.5 0 100 .01",
  inbox: "M4 13h4l2 3h4l2-3h4M4 13l2.5-7h11L20 13v5a2 2 0 01-2 2H6a2 2 0 01-2-2z",
};

function Icon({ name, size = 16, stroke = 1.7, fill = "none", style }) {
  const d = ICONS[name];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill}
      stroke="currentColor" strokeWidth={stroke} strokeLinecap="round"
      strokeLinejoin="round" style={{ flex: "none", ...style }}>
      <path d={d} />
    </svg>
  );
}

/* ---- 심각도 색상 ---- */
const SEV = {
  1: { c: "var(--sev-1)", dim: "var(--sev-1-dim)", label: "경미" },
  2: { c: "var(--sev-2)", dim: "var(--sev-2-dim)", label: "주의" },
  3: { c: "var(--sev-3)", dim: "var(--sev-3-dim)", label: "확인" },
  4: { c: "var(--sev-4)", dim: "var(--sev-4-dim)", label: "위험" },
  5: { c: "var(--sev-5)", dim: "var(--sev-5-dim)", label: "심각" },
};

function SevChip({ lv, size = "md" }) {
  const s = SEV[lv];
  const pad = size === "sm" ? "1px 6px" : "2px 8px";
  const fs = size === "sm" ? 11 : 12;
  return (
    <span className="mono" style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: pad, borderRadius: 6, fontSize: fs, fontWeight: 600,
      color: s.c, background: s.dim, border: `1px solid ${s.c}`,
      letterSpacing: "0.02em", whiteSpace: "nowrap",
    }}>
      <span style={{ width: 6, height: 6, borderRadius: 6, background: s.c }} />
      Lv.{lv}
    </span>
  );
}

const STATUS = {
  ok: { c: "var(--ok)", label: "정상" },
  warn: { c: "var(--warn)", label: "주의" },
  fail: { c: "var(--err)", label: "실패" },
  mute: { c: "var(--tx-3)", label: "비활성" },
};

function StatusDot({ status, pulse }) {
  const s = STATUS[status] || STATUS.ok;
  return (
    <span style={{
      width: 8, height: 8, borderRadius: 8, background: s.c, flex: "none",
      boxShadow: `0 0 0 3px color-mix(in oklab, ${s.c} 18%, transparent)`,
      animation: pulse ? "pulse-dot 1.4s ease-in-out infinite" : "none",
    }} />
  );
}

/* ---- 패널 셸 ---- */
function Panel({ title, icon, mod, right, children, style, className = "", pad = true }) {
  return (
    <section className={"panel " + className} style={{
      background: "var(--bg-1)", border: "1px solid var(--line-soft)",
      borderRadius: "var(--radius-lg)", display: "flex", flexDirection: "column",
      minHeight: 0, overflow: "hidden", ...style,
    }}>
      {title && (
        <header style={{
          display: "flex", alignItems: "center", gap: 9,
          padding: "11px 14px", borderBottom: "1px solid var(--line-soft)",
          flex: "none",
        }}>
          {icon && (
            <span style={{ color: mod ? `var(${mod})` : "var(--tx-2)", display: "flex" }}>
              <Icon name={icon} size={16} />
            </span>
          )}
          <h3 style={{ margin: 0, fontSize: 13, fontWeight: 650, letterSpacing: "-0.01em", color: "var(--tx-0)" }}>{title}</h3>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>{right}</div>
        </header>
      )}
      <div style={{ minHeight: 0, flex: 1, display: "flex", flexDirection: "column", padding: pad ? 14 : 0, overflow: "auto" }}>
        {children}
      </div>
    </section>
  );
}

/* ---- 작은 KPI 셀 ---- */
function Stat({ label, value, unit, accent, sub }) {
  return (
    <div style={{
      background: "var(--bg-2)", border: "1px solid var(--line-soft)",
      borderRadius: "var(--radius)", padding: "10px 12px", minWidth: 0,
    }}>
      <div style={{ fontSize: 11, color: "var(--tx-2)", marginBottom: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</div>
      <div className="mono tnum" style={{ fontSize: 20, fontWeight: 600, color: accent || "var(--tx-0)", lineHeight: 1.1 }}>
        {value}<span style={{ fontSize: 12, color: "var(--tx-2)", marginLeft: 3, fontWeight: 500 }}>{unit}</span>
      </div>
      {sub && <div style={{ fontSize: 11, color: "var(--tx-3)", marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

function Btn({ children, kind = "ghost", icon, onClick, disabled, style, title }) {
  const base = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7,
    padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600,
    border: "1px solid transparent", transition: "all .14s ease",
    whiteSpace: "nowrap", opacity: disabled ? 0.45 : 1,
    pointerEvents: disabled ? "none" : "auto",
  };
  const kinds = {
    primary: { background: "var(--accent)", color: "oklch(0.16 0.02 250)", borderColor: "var(--accent)" },
    ghost: { background: "var(--bg-2)", color: "var(--tx-1)", borderColor: "var(--line)" },
    quiet: { background: "transparent", color: "var(--tx-2)", borderColor: "transparent" },
  };
  return (
    <button title={title} onClick={onClick} disabled={disabled}
      className="btn-hover"
      style={{ ...base, ...kinds[kind], ...style }}>
      {icon && <Icon name={icon} size={15} />}
      {children}
    </button>
  );
}

/* ---- 작업 상태 / 검수 배지 ---- */
const JOB_STATUS = {
  "완료": "var(--ok)", "처리중": "var(--accent)", "대기": "var(--tx-3)", "오류": "var(--err)",
};
function JobStatusPill({ status, progress }) {
  const c = JOB_STATUS[status] || "var(--tx-3)";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, color: c, fontWeight: 600, whiteSpace: "nowrap" }}>
      <span style={{ width: 7, height: 7, borderRadius: 7, background: c, animation: status === "처리중" ? "pulse-dot 1.1s infinite" : "none" }} />
      {status}{status === "처리중" && progress != null ? ` ${Math.round(progress * 100)}%` : ""}
    </span>
  );
}
const REVIEW_STYLE = {
  "승인": { c: "var(--ok)", b: "color-mix(in oklab, var(--ok) 14%, transparent)" },
  "검수중": { c: "var(--warn)", b: "color-mix(in oklab, var(--warn) 14%, transparent)" },
  "반려": { c: "var(--err)", b: "color-mix(in oklab, var(--err) 14%, transparent)" },
  "미검수": { c: "var(--tx-2)", b: "var(--bg-3)" },
  "—": { c: "var(--tx-3)", b: "transparent" },
};
function ReviewPill({ status }) {
  const s = REVIEW_STYLE[status] || REVIEW_STYLE["—"];
  return (
    <span style={{ fontSize: 11, fontWeight: 600, color: s.c, background: s.b, padding: "2px 9px", borderRadius: 6, whiteSpace: "nowrap" }}>{status}</span>
  );
}

/* ---- 프레임 썸네일 (백엔드 프레임 추출, 실패 시 줄무늬 폴백) ---- */
function Thumb({ jobId, t, style, label, borderColor }) {
  const [err, setErr] = useState(false);
  const tv = typeof t === "number" ? t.toFixed(1) : t;
  return (
    <div style={{
      position: "relative", overflow: "hidden", flex: "none",
      background: "var(--bg-inset)", border: "1px solid var(--line)",
      backgroundImage: "repeating-linear-gradient(135deg, oklch(0.22 0.012 250) 0 2px, transparent 2px 9px)",
      ...style,
    }}>
      {jobId && !err && (
        <img src={`/api/jobs/${jobId}/frame?t=${tv}`} alt="" loading="lazy" onError={() => setErr(true)}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      )}
      {borderColor && <span style={{ position: "absolute", inset: "22% 30%", border: `1.5px solid ${borderColor}`, borderRadius: 2 }} />}
      {label != null && (
        <span className="mono" style={{ position: "absolute", bottom: 1, right: 3, fontSize: 8, color: "var(--tx-1)", background: "rgba(0,0,0,.55)", padding: "0 3px", borderRadius: 2 }}>{label}</span>
      )}
    </div>
  );
}

export {
  Icon, ICONS, SEV, SevChip, STATUS, StatusDot, Panel, Stat, Btn,
  JOB_STATUS, JobStatusPill, REVIEW_STYLE, ReviewPill, Thumb,
};

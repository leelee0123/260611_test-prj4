/* ============================================================
   타임라인 — 멀티 레인 + 플레이헤드 + 마커 선택(리스트 연동)
   ============================================================ */
import { useState, useEffect, useRef, useMemo } from "react";
import { Icon, SEV } from "./shared.jsx";

function Timeline({ sel, onSel, time, onSeek, playing, compact }) {
  const D = window.DATA;
  const dur = D.DURATION;
  const railRef = useRef(null);
  const pct = (s) => (s / dur) * 100;

  const seekFromEvent = (e) => {
    const rail = railRef.current;
    if (!rail) return;
    const r = rail.getBoundingClientRect();
    const x = Math.min(Math.max(0, e.clientX - r.left), r.width);
    onSeek((x / r.width) * dur);
  };
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    if (!drag) return;
    const mv = (e) => seekFromEvent(e);
    const up = () => setDrag(false);
    window.addEventListener("mousemove", mv);
    window.addEventListener("mouseup", up);
    return () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); };
  }, [drag]);

  // 라우드니스 폴리라인
  const series = D.techQC.loudness.series;
  const loudPath = useMemo(() => {
    const min = -60, max = -10;
    return series.map((p, i) => {
      const x = (p.t / dur) * 100;
      const y = 100 - ((p.v - min) / (max - min)) * 100;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${Math.max(0, Math.min(100, y)).toFixed(2)}`;
    }).join(" ");
  }, []);
  const targetY = (() => { const min = -60, max = -10; return 100 - ((-24 - min) / (max - min)) * 100; })();

  // 시간 눈금
  const ticks = [];
  for (let s = 0; s <= dur; s += 60) ticks.push(s);

  const laneH = compact ? 22 : 28;
  const LaneLabel = ({ icon, mod, children }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--tx-2)", width: 96, flex: "none", paddingRight: 8 }}>
      <span style={{ color: mod ? `var(${mod})` : "var(--tx-2)", display: "flex" }}><Icon name={icon} size={13} /></span>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{children}</span>
    </div>
  );

  const isSel = (type, id) => sel && sel.type === type && sel.id === id;

  return (
    <div style={{
      background: "var(--bg-1)", border: "1px solid var(--line-soft)", borderRadius: "var(--radius-lg)",
      padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8, flex: "none",
    }}>
      {/* 헤더: 플레이 컨트롤 + 시간 */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button onClick={() => onSeek(time, !playing)} title={playing ? "일시정지" : "재생"}
          style={{ width: 30, height: 30, borderRadius: 8, background: "var(--accent)", color: "oklch(0.16 0.02 250)", border: "none", display: "grid", placeItems: "center" }}>
          <Icon name={playing ? "pause" : "play"} size={15} fill="currentColor" stroke={0} />
        </button>
        <div className="tc" style={{ fontSize: 14, fontWeight: 600, color: "var(--tx-0)" }}>{D.tc(time)}</div>
        <div className="tc" style={{ fontSize: 11.5, color: "var(--tx-3)" }}>/ {D.tc(dur)}</div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 14, fontSize: 11, color: "var(--tx-3)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: "var(--sev-5)" }} />금칙</span>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: "var(--mod-tech)" }} />블랙</span>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: "var(--mod-cap)" }} />자막</span>
        </div>
      </div>

      {/* 눈금자 + 레인 (플레이헤드 공유) */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4, position: "relative" }}>
        {/* 클릭 가능한 시간축 영역 */}
        <div style={{ display: "flex", alignItems: "stretch" }}>
          <div style={{ width: 96, flex: "none" }} />
          <div
            ref={railRef}
            onMouseDown={(e) => { setDrag(true); seekFromEvent(e); }}
            style={{ position: "relative", flex: 1, cursor: "pointer", userSelect: "none" }}>

            {/* 눈금 */}
            <div style={{ position: "relative", height: 16, borderBottom: "1px solid var(--line-soft)" }}>
              {ticks.map((s) => (
                <div key={s} style={{ position: "absolute", left: `${pct(s)}%`, top: 0, bottom: 0 }}>
                  <span className="tc" style={{ position: "absolute", left: 3, top: 1, fontSize: 9.5, color: "var(--tx-3)" }}>{D.clock(s)}</span>
                  <span style={{ position: "absolute", left: 0, bottom: 0, width: 1, height: 5, background: "var(--line)" }} />
                </div>
              ))}
            </div>

            {/* 라우드니스 레인 */}
            <Lane h={compact ? 30 : 40}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
                <line x1="0" y1={targetY} x2="100" y2={targetY} stroke="var(--tx-3)" strokeWidth="0.5" strokeDasharray="2 1.5" vectorEffect="non-scaling-stroke" />
                <path d={loudPath} fill="none" stroke="var(--mod-tech)" strokeWidth="1.3" vectorEffect="non-scaling-stroke" opacity="0.9" />
              </svg>
              {/* 과대 구간 강조 */}
              <span style={{ position: "absolute", left: `${pct(327)}%`, width: `${pct(38)}%`, top: 0, bottom: 0, background: "var(--sev-4-dim)", borderLeft: "1px solid var(--sev-4)", borderRight: "1px solid var(--sev-4)" }} />
              <span style={{ position: "absolute", left: `${pct(578)}%`, width: `${pct(30)}%`, top: 0, bottom: 0, background: "var(--sev-3-dim)" }} />
            </Lane>

            {/* 블랙/프리즈 레인 */}
            <Lane h={laneH}>
              {D.techQC.blacks.map((b, i) => (
                <Range key={"bk" + i} x={pct(b.start)} w={Math.max(0.4, pct(b.end - b.start))}
                  color={b.status === "warn" ? "var(--warn)" : "var(--mod-tech)"}
                  selected={isSel("black", i)}
                  onClick={(e) => { e.stopPropagation(); onSel({ type: "black", id: i }); onSeek(b.start); }} />
              ))}
              {D.techQC.freezes.map((b, i) => (
                <Range key={"fz" + i} x={pct(b.start)} w={Math.max(0.4, pct(b.end - b.start))} color="var(--warn)" hollow
                  onClick={(e) => { e.stopPropagation(); onSeek(b.start); }} />
              ))}
            </Lane>

            {/* 금칙 레인 (심각도 색상) */}
            <Lane h={laneH}>
              {D.block.map((b) => (
                <Marker key={b.id} x={pct(b.t)} color={SEV[b.sev].c}
                  selected={isSel("block", b.id)} h={6 + b.sev * 2.5}
                  onClick={(e) => { e.stopPropagation(); onSel({ type: "block", id: b.id }); onSeek(b.t); }} />
              ))}
            </Lane>

            {/* 자막 레인 */}
            <Lane h={laneH}>
              {D.captions.map((c) => (
                <Range key={"cap" + c.idx} x={pct(c.start)} w={Math.max(0.3, pct(c.end - c.start))}
                  color={c.corrected ? "var(--mod-cap)" : "color-mix(in oklab, var(--mod-cap) 50%, var(--bg-3))"} thin
                  selected={isSel("cap", c.idx)}
                  onClick={(e) => { e.stopPropagation(); onSel({ type: "cap", id: c.idx }); onSeek(c.start); }} />
              ))}
            </Lane>

            {/* 플레이헤드 */}
            <div style={{ position: "absolute", left: `${pct(time)}%`, top: 0, bottom: 0, width: 0, pointerEvents: "none", zIndex: 5 }}>
              <div style={{ position: "absolute", top: 0, bottom: 0, width: 1.5, background: "var(--accent)", transform: "translateX(-50%)" }} />
              <div style={{ position: "absolute", top: -2, left: 0, transform: "translateX(-50%)", width: 9, height: 9, borderRadius: 2, background: "var(--accent)", boxShadow: "0 0 0 2px var(--bg-1)" }} />
            </div>
          </div>
        </div>

        {/* 레인 라벨 오버레이 */}
        <div style={{ position: "absolute", top: 20, left: 0, display: "flex", flexDirection: "column", gap: 4, pointerEvents: "none" }}>
          <div style={{ height: compact ? 30 : 40, display: "flex", alignItems: "center" }}><LaneLabel icon="wave" mod="--mod-tech">라우드니스</LaneLabel></div>
          <div style={{ height: laneH, display: "flex", alignItems: "center" }}><LaneLabel icon="film" mod="--mod-tech">블랙/프리즈</LaneLabel></div>
          <div style={{ height: laneH, display: "flex", alignItems: "center" }}><LaneLabel icon="shield" mod="--mod-block">금칙</LaneLabel></div>
          <div style={{ height: laneH, display: "flex", alignItems: "center" }}><LaneLabel icon="caption" mod="--mod-cap">자막</LaneLabel></div>
        </div>
      </div>
    </div>
  );
}

function Lane({ h, children }) {
  return (
    <div style={{ position: "relative", height: h, background: "var(--bg-inset)", borderRadius: 5, marginTop: 4, border: "1px solid var(--line-soft)", overflow: "hidden" }}>
      {children}
    </div>
  );
}
function Range({ x, w, color, selected, onClick, thin, hollow }) {
  return (
    <button onClick={onClick} title="" style={{
      position: "absolute", left: `${x}%`, width: `${w}%`,
      top: thin ? "30%" : "18%", bottom: thin ? "30%" : "18%",
      minWidth: 3, background: hollow ? "transparent" : color, borderRadius: 3,
      border: selected ? "1.5px solid var(--tx-0)" : hollow ? `1.5px dashed ${color}` : "none",
      boxShadow: selected ? "0 0 0 2px var(--bg-1)" : "none",
      padding: 0, cursor: "pointer", outline: "none",
    }} />
  );
}
function Marker({ x, color, h, selected, onClick }) {
  return (
    <button onClick={onClick} style={{
      position: "absolute", left: `${x}%`, bottom: 3, transform: "translateX(-50%)",
      width: selected ? 12 : 9, height: h + (selected ? 4 : 0),
      background: color, borderRadius: 2, padding: 0, cursor: "pointer",
      border: selected ? "1.5px solid var(--tx-0)" : "1px solid color-mix(in oklab, black 25%, transparent)",
      boxShadow: selected ? "0 0 10px " + color : "none", outline: "none",
    }} />
  );
}

export { Timeline };

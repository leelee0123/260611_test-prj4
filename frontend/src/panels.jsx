/* ============================================================
   상세 패널 — 영상 프리뷰 / 기술 / 자막 / 금칙 / 검색
   ============================================================ */

/* ---------- 영상 프리뷰 스테이지 ---------- */
import { useState, useEffect, useRef } from "react";
import { Icon, SEV, Stat, StatusDot } from "./shared.jsx";
import { api } from "./api.js";

function VideoStage({ time, sel, onSel, big }) {
  const D = window.DATA;
  const jobId = D.source && D.source.id;
  const vidRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // 현재 시각에 가까운 금칙/자막
  const activeBlock = D.block.find((b) => Math.abs(b.t - time) < 2.0);
  const activeCap = D.captions.find((c) => time >= c.start && time <= c.end);

  // 잡 변경 시 비디오 상태 초기화
  useEffect(() => { setReady(false); setFailed(false); }, [jobId]);

  // 플레이헤드(time)에 비디오 프레임 동기화
  useEffect(() => {
    const v = vidRef.current;
    if (!v || !ready) return;
    if (Math.abs(v.currentTime - time) > 0.2) { try { v.currentTime = time; } catch { /* seek 무시 */ } }
  }, [time, ready]);

  const showVideo = jobId && !failed;

  return (
    <div style={{
      position: "relative", width: big ? "auto" : "100%", height: big ? "100%" : "auto",
      aspectRatio: "16/9", margin: big ? "0 auto" : 0,
      background: "#000", borderRadius: "var(--radius)", overflow: "hidden",
      border: "1px solid var(--line)",
      maxWidth: "100%", maxHeight: big ? "100%" : 300,
    }}>
      {/* 실제 영상 (있으면) */}
      {showVideo && (
        <video ref={vidRef} src={api.videoUrl(jobId)} muted playsInline preload="auto"
          onLoadedData={() => setReady(true)} onError={() => setFailed(true)}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", background: "#000" }} />
      )}

      {/* 스트라이프 플레이스홀더 (영상 없음/로딩) */}
      {(!showVideo || !ready) && (
        <>
          <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(135deg, oklch(0.22 0.012 250) 0 2px, transparent 2px 13px)", opacity: 0.7 }} />
          <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
            <div className="mono" style={{ fontSize: 11, color: "var(--tx-3)", textAlign: "center", letterSpacing: "0.04em" }}>
              {showVideo ? "영상 로딩…" : "PROGRAM FEED"}<br />
              <span style={{ fontSize: 22, color: "var(--tx-2)", fontWeight: 600 }}>{D.tc(time)}</span>
            </div>
          </div>
        </>
      )}

      {/* 안전 프레임 가이드 */}
      <div style={{ position: "absolute", inset: "6%", border: "1px solid oklch(1 0 0 / 0.06)", borderRadius: 2, pointerEvents: "none" }} />

      {/* 금칙 후보 영역 표시 */}
      {activeBlock && (
        <div style={{
          position: "absolute", left: "30%", top: "26%", width: "34%", height: "44%",
          border: `2px solid ${SEV[activeBlock.sev].c}`, borderRadius: 4,
          boxShadow: big ? "none" : `0 0 0 9999px ${SEV[activeBlock.sev].dim}`,
          animation: "pulse-dot 1.6s ease-in-out infinite", pointerEvents: "none",
        }}>
          <span className="mono" style={{
            position: "absolute", top: -22, left: -2, fontSize: 10.5, fontWeight: 600,
            color: "oklch(0.16 0.02 250)", background: SEV[activeBlock.sev].c, padding: "1px 6px", borderRadius: 4, whiteSpace: "nowrap",
          }}>
            {activeBlock.cat} · Lv.{activeBlock.sev}
          </span>
        </div>
      )}

      {/* 자막 오버레이 */}
      {activeCap && (
        <div style={{
          position: "absolute", left: 0, right: 0, bottom: "9%", textAlign: "center", padding: "0 12%",
        }}>
          <span style={{
            display: "inline", background: "oklch(0 0 0 / 0.72)", color: "#fff", padding: "3px 10px",
            borderRadius: 3, fontSize: big ? 16 : 13, fontWeight: 500, lineHeight: 1.5, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
          }}>{activeCap.text}</span>
        </div>
      )}

      {/* REC / 채널 HUD */}
      <div style={{ position: "absolute", top: 10, left: 12, display: "flex", alignItems: "center", gap: 7 }}>
        <span style={{ width: 8, height: 8, borderRadius: 8, background: "var(--err)", animation: "pulse-dot 1.2s infinite" }} />
        <span className="mono" style={{ fontSize: 10.5, color: "var(--tx-1)", letterSpacing: "0.05em" }}>{D.source.id}</span>
      </div>
      <div className="mono" style={{ position: "absolute", top: 10, right: 12, fontSize: 10.5, color: "var(--tx-2)" }}>CH1·2 MAIN</div>
    </div>
  );
}

/* ---------- 1. 기술 검수 ---------- */
function TechPanel({ onSel, sel }) {
  const D = window.DATA, q = D.techQC;
  const lk = q.loudness;
  const dev = (lk.integratedLKFS - lk.targetLKFS).toFixed(1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 9 }}>
        <Stat label="통합 라우드니스" value={lk.integratedLKFS} unit="LKFS" accent="var(--warn)" sub={`목표 ${lk.targetLKFS} · 편차 ${dev > 0 ? "+" : ""}${dev}`} />
        <Stat label="트루피크" value={lk.truePeakDBTP} unit="dBTP" sub="한계 -1.0" />
        <Stat label="LRA" value={lk.lra} unit="LU" sub="다이내믹 레인지" />
        <Stat label="블랙 구간" value={q.blacks.length} unit="개" accent={q.blacks.some(b=>b.status==="warn")?"var(--warn)":"var(--ok)"} sub={`프리즈 ${q.freezes.length}건`} />
      </div>

      {/* 오디오 채널 미터 */}
      <div>
        <SubHead icon="wave" mod="--mod-tech">오디오 채널 (8ch)</SubHead>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 7 }}>
          {q.audio.map((a) => {
            const lvl = Math.max(0, Math.min(1, (a.peak + 60) / 60));
            const c = a.status === "warn" ? "var(--warn)" : a.status === "mute" ? "var(--tx-3)" : "var(--ok)";
            return (
              <div key={a.ch} style={{ display: "flex", alignItems: "center", gap: 9, padding: "7px 10px", background: "var(--bg-2)", borderRadius: 8, border: "1px solid var(--line-soft)" }}>
                <span className="mono" style={{ fontSize: 11, fontWeight: 600, width: 30, color: "var(--tx-1)" }}>{a.ch}</span>
                <span style={{ fontSize: 11, color: "var(--tx-2)", width: 56, flex: "none" }}>{a.role}</span>
                <div style={{ flex: 1, height: 6, background: "var(--bg-inset)", borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${lvl * 100}%`, background: `linear-gradient(90deg, var(--ok), ${a.peak > -3 ? "var(--err)" : "var(--ok)"})`, borderRadius: 4 }} />
                </div>
                <span className="mono tnum" style={{ fontSize: 11, color: c, width: 44, textAlign: "right" }}>{a.peak <= -90 ? "—∞" : a.peak}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 블랙/프리즈 리스트 */}
      <div>
        <SubHead icon="film" mod="--mod-tech">블랙 / 프리즈 구간</SubHead>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {[...q.blacks.map((b,i)=>({...b,_t:"black",_i:i})), ...q.freezes.map((b,i)=>({...b,_t:"freeze",_i:i}))].sort((a,b)=>a.start-b.start).map((b, i) => (
            <button key={i} onClick={() => onSel({ type: b._t === "black" ? "black" : "freeze", id: b._i, t: b.start })}
              className="row-hover" style={{
                display: "flex", alignItems: "center", gap: 10, padding: "8px 11px", textAlign: "left",
                background: sel && sel.type === b._t && sel.id === b._i ? "var(--bg-3)" : "var(--bg-2)",
                border: "1px solid var(--line-soft)", borderRadius: 8, color: "inherit", width: "100%",
              }}>
              <StatusDot status={b.status} />
              <span className="tc" style={{ fontSize: 11.5, color: "var(--tx-1)", width: 96 }}>{D.tc(b.start)}</span>
              <span style={{ fontSize: 12.5, color: "var(--tx-0)", flex: 1 }}>{b.type}</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--tx-2)" }}>{(b.end - b.start).toFixed(1)}s</span>
              {b.note && <span style={{ fontSize: 10.5, color: "var(--warn)" }}>{b.note}</span>}
            </button>
          ))}
        </div>
      </div>

      {/* 체크리스트 */}
      <div>
        <SubHead icon="check" mod="--mod-tech">규격 체크리스트</SubHead>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          {q.checks.map((c, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 9, padding: "7px 10px", background: "var(--bg-2)", borderRadius: 8, border: "1px solid var(--line-soft)" }}>
              <StatusDot status={c.status} />
              <span style={{ fontSize: 12, color: "var(--tx-1)", flex: 1 }}>{c.label}</span>
              <span className="mono" style={{ fontSize: 11, color: c.status === "fail" ? "var(--err)" : c.status === "warn" ? "var(--warn)" : "var(--tx-2)" }}>{c.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- 2. 자막 ---------- */
function CapPanel({ onSel, sel, time }) {
  const D = window.DATA;
  const [showDiff, setShowDiff] = useState(true);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 9 }}>
        <Stat label="인식 엔진" value="Whisper" unit="large-v3" sub={D.captionsMeta.cues + " 큐"} />
        <Stat label="평균 신뢰도" value={(D.captionsMeta.avgConf * 100).toFixed(0)} unit="%" accent="var(--ok)" />
        <Stat label="AI 교정" value={D.captionsMeta.corrected} unit="건" accent="var(--mod-cap)" sub="맞춤법·문장부호" />
        <Stat label="출력 포맷" value="SRT" unit="· SMI" sub="2종 생성" />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <SubHead icon="caption" mod="--mod-cap" noMargin>자막 큐 · 원문↔교정 비교</SubHead>
        <label style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "var(--tx-2)", cursor: "pointer" }}>
          <input type="checkbox" checked={showDiff} onChange={(e) => setShowDiff(e.target.checked)} style={{ accentColor: "var(--mod-cap)" }} />
          교정 전후 표시
        </label>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {D.captions.map((c) => {
          const active = sel && sel.type === "cap" && sel.id === c.idx;
          const playing = time >= c.start && time <= c.end;
          return (
            <button key={c.idx} onClick={() => onSel({ type: "cap", id: c.idx, t: c.start })}
              className="row-hover" style={{
                textAlign: "left", display: "flex", flexDirection: "column", gap: 4, padding: "9px 12px",
                background: active ? "var(--bg-3)" : playing ? "color-mix(in oklab, var(--mod-cap) 9%, var(--bg-2))" : "var(--bg-2)",
                border: `1px solid ${active ? "var(--mod-cap)" : "var(--line-soft)"}`, borderRadius: 9, color: "inherit", width: "100%",
              }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <span className="mono" style={{ fontSize: 10.5, color: "var(--tx-3)", width: 18 }}>#{c.idx}</span>
                <span className="tc" style={{ fontSize: 10.5, color: "var(--tx-2)" }}>{c.tcStart} → {c.tcEnd}</span>
                {c.corrected && <span style={{ fontSize: 10, color: "var(--mod-cap)", background: "color-mix(in oklab, var(--mod-cap) 16%, transparent)", padding: "1px 6px", borderRadius: 5, fontWeight: 600 }}>교정됨</span>}
                <span className="mono tnum" style={{ marginLeft: "auto", fontSize: 10, color: c.conf > 0.9 ? "var(--ok)" : "var(--warn)" }}>{(c.conf * 100).toFixed(0)}%</span>
              </div>
              {showDiff && c.corrected && (
                <div className="mono" style={{ fontSize: 11.5, color: "var(--tx-3)", textDecoration: "line-through", textDecorationColor: "var(--err)" }}>{c.raw}</div>
              )}
              <div style={{ fontSize: 13, color: "var(--tx-0)", lineHeight: 1.5 }}>{c.text}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 작은 헤더 ---------- */
function SubHead({ icon, mod, children, noMargin }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, margin: noMargin ? 0 : "0 0 9px" }}>
      {icon && <span style={{ color: mod ? `var(${mod})` : "var(--tx-2)", display: "flex" }}><Icon name={icon} size={14} /></span>}
      <span style={{ fontSize: 12, fontWeight: 650, color: "var(--tx-1)", letterSpacing: "-0.01em" }}>{children}</span>
    </div>
  );
}

export { VideoStage, TechPanel, CapPanel, SubHead };

/* ============================================================
   결과 워크스테이션 — 프리뷰 · 타임라인 · 브라우저 · 인스펙터
   레이아웃 3종 (workstation / theater / review)
   ============================================================ */

import { useState, useEffect, useCallback } from "react";
import { Icon, Btn, Panel, ReviewPill } from "./shared.jsx";
import { VideoStage, TechPanel, CapPanel } from "./panels.jsx";
import { BlockPanel, SearchPanel } from "./panels2.jsx";
import { Timeline } from "./timeline.jsx";
import { Inspector, OutputsCard } from "./inspector.jsx";

const TABS = [
  { key: "tech", label: "기술 검수", icon: "wave", mod: "--mod-tech" },
  { key: "cap", label: "자막", icon: "caption", mod: "--mod-cap" },
  { key: "block", label: "금칙 검수", icon: "shield", mod: "--mod-block" },
  { key: "search", label: "통합 검색", icon: "search", mod: "--mod-search" },
];

function ResultsWorkstation({ job, jobs, onSelectJob, layout, onReset, initialTime }) {
  const D = window.DATA;
  const firstBlock = (D.block && D.block[0]) || null;
  const firstCap = (D.captions && D.captions[0]) || null;
  const defaultSel = firstBlock
    ? { type: "block", id: firstBlock.id, t: firstBlock.t }
    : firstCap ? { type: "cap", id: firstCap.idx, t: firstCap.start } : null;
  const defaultTime = initialTime != null ? initialTime
    : firstBlock ? firstBlock.t : firstCap ? firstCap.start : 0;
  const [tab, setTab] = useState(firstBlock ? "block" : "cap");
  const [sel, setSel] = useState(defaultSel);
  const [time, setTime] = useState(defaultTime);
  const [playing, setPlaying] = useState(false);

  // 아카이브/검색에서 특정 시각으로 진입
  useEffect(() => {
    if (initialTime == null) return;
    setTime(initialTime);
    const near = D.block.find((b) => Math.abs(b.t - initialTime) < 3);
    if (near) { setSel({ type: "block", id: near.id, t: near.t }); setTab("block"); }
  }, [initialTime, job && job.id]);

  // 재생 시뮬레이션
  useEffect(() => {
    if (!playing) return;
    let raf, last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000; last = now;
      setTime((t) => { const n = t + dt; if (n >= D.DURATION) { setPlaying(false); return D.DURATION; } return n; });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const seek = useCallback((t, play) => {
    setTime(Math.max(0, Math.min(D.DURATION, t)));
    if (play !== undefined) setPlaying(play);
  }, []);

  // 선택 시 해당 탭으로 전환 + 시킹
  const select = useCallback((s) => {
    setSel(s);
    if (s.t !== undefined) setTime(s.t);
    const map = { block: "block", cap: "cap", black: "tech", freeze: "tech", scene: "search" };
    if (map[s.type]) setTab(map[s.type]);
  }, []);

  const browser = (
    <Browser tab={tab} setTab={setTab} sel={sel} onSel={select} time={time} />
  );
  const preview = <VideoStage time={time} sel={sel} onSel={select} big={layout === "theater"} />;
  const timeline = <Timeline sel={sel} onSel={select} time={time} onSeek={seek} playing={playing} compact={layout === "review"} />;
  const inspector = <Inspector sel={sel} seek={seek} />;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ResultTopbar job={job} jobs={jobs} onSelectJob={onSelectJob} onReset={onReset} />
      <div style={{ flex: 1, minHeight: 0, padding: 14, paddingTop: 0 }}>
        {layout === "theater" ? (
          <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 12, minHeight: 0 }}>
            <div style={{ display: "flex", gap: 12, flex: "none", height: "42vh" }}>
              <div style={{ flex: 1, minWidth: 0, display: "flex" }}>{preview}</div>
              <div style={{ width: 300, flex: "none", display: "flex" }}><OutputsCard compact /></div>
            </div>
            {timeline}
            <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0, display: "flex" }}>{browser}</div>
              <div style={{ width: 360, flex: "none", display: "flex" }}>{inspector}</div>
            </div>
          </div>
        ) : layout === "review" ? (
          <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 12, minHeight: 0 }}>
            {timeline}
            <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0, display: "flex" }}>{browser}</div>
              <div style={{ width: 340, flex: "none", display: "flex", flexDirection: "column", gap: 12, minHeight: 0 }}>
                <div style={{ flex: "none" }}>{preview}</div>
                <div style={{ flex: 1, minHeight: 0, display: "flex" }}>{inspector}</div>
              </div>
            </div>
          </div>
        ) : (
          // workstation (default)
          <div style={{ height: "100%", display: "flex", gap: 12, minHeight: 0 }}>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 12, minHeight: 0 }}>
              {timeline}
              <div style={{ flex: 1, minHeight: 0, display: "flex" }}>{browser}</div>
            </div>
            <div style={{ width: 380, flex: "none", display: "flex", flexDirection: "column", gap: 12, minHeight: 0 }}>
              <div style={{ flex: "none" }}>{preview}</div>
              <div style={{ flex: 1, minHeight: 0, display: "flex" }}>{inspector}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- 결과 상단바 ---------- */
function ResultTopbar({ job, jobs, onSelectJob, onReset }) {
  const D = window.DATA, s = D.source;
  const [open, setOpen] = useState(false);
  const fileName = job ? job.file : s.id;
  const doneJobs = (jobs || []).filter((j) => j.status === "완료");
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", flex: "none", position: "relative" }}>
      <div style={{ width: 38, height: 38, borderRadius: 9, background: "var(--bg-2)", border: "1px solid var(--line)", display: "grid", placeItems: "center", color: "var(--accent)", flex: "none" }}>
        <Icon name="film" size={19} />
      </div>
      <button onClick={() => setOpen((o) => !o)} style={{ background: "transparent", border: "none", color: "inherit", textAlign: "left", padding: 0, display: "flex", alignItems: "center", gap: 9, minWidth: 0, cursor: "pointer" }}>
        <div style={{ minWidth: 0 }}>
          <div className="mono" style={{ fontSize: 13.5, fontWeight: 600, color: "var(--tx-0)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 7 }}>
            {fileName}
            <span style={{ color: "var(--tx-3)", display: "flex", transform: open ? "rotate(90deg)" : "none", transition: "transform .15s" }}><Icon name="chevron" size={14} /></span>
          </div>
          <div style={{ fontSize: 11, color: "var(--tx-3)", display: "flex", gap: 10, marginTop: 1 }}>
            <span>{job ? job.id : s.id}</span><span>{job ? job.program : ""}</span><span>{s.resolution} · {s.fps}fps</span><span>{job ? job.durLabel : s.durationLabel}</span>
          </div>
        </div>
      </button>
      {/* 영상 선택 드롭다운 */}
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
          <div style={{ position: "absolute", top: 58, left: 60, width: 380, zIndex: 41, background: "var(--bg-1)", border: "1px solid var(--line)", borderRadius: 12, boxShadow: "var(--shadow-pop)", padding: 6, maxHeight: 360, overflow: "auto" }}>
            <div style={{ fontSize: 10.5, color: "var(--tx-3)", padding: "6px 10px", fontWeight: 600, letterSpacing: "0.03em" }}>완료된 영상 {doneJobs.length}</div>
            {doneJobs.map((j) => (
              <button key={j.id} onClick={() => { onSelectJob(j.id); setOpen(false); }} className="row-hover" style={{
                display: "flex", alignItems: "center", gap: 11, padding: "9px 10px", width: "100%", textAlign: "left", color: "inherit",
                background: job && j.id === job.id ? "var(--bg-2)" : "transparent", border: "none", borderRadius: 8,
              }}>
                <span style={{ color: "var(--tx-3)", display: "flex" }}><Icon name="film" size={15} /></span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="mono" style={{ fontSize: 12, color: "var(--tx-0)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{j.file}</div>
                  <div style={{ fontSize: 10.5, color: "var(--tx-3)" }}>{j.program} · {j.durLabel}</div>
                </div>
                {j.block > 0 && <span className="mono" style={{ fontSize: 10.5, color: `var(--sev-${j.maxSev})` }}>금칙 {j.block}</span>}
                <ReviewPill status={j.review} />
              </button>
            ))}
          </div>
        </>
      )}
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 16 }}>
        <SummaryChip icon="warn" c="var(--warn)" label="기술 검수" value="주의 2" />
        <SummaryChip icon="caption" c="var(--mod-cap)" label="자막" value={D.captionsMeta.cues + " 큐"} />
        <SummaryChip icon="shield" c="var(--sev-5)" label="금칙" value={D.blockMeta.flagged + " 건"} />
        <div style={{ width: 1, height: 26, background: "var(--line)" }} />
        <Btn kind="ghost" icon="upload" onClick={onReset}>새 분석</Btn>
      </div>
    </div>
  );
}
function SummaryChip({ icon, c, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ color: c, display: "flex" }}><Icon name={icon} size={15} /></span>
      <div style={{ lineHeight: 1.1 }}>
        <div style={{ fontSize: 10, color: "var(--tx-3)" }}>{label}</div>
        <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, color: "var(--tx-0)" }}>{value}</div>
      </div>
    </div>
  );
}

/* ---------- 브라우저 (탭 + 패널) ---------- */
function Browser({ tab, setTab, sel, onSel, time }) {
  return (
    <Panel pad={false} style={{ flex: 1 }}
      title={null}>
      <div style={{ display: "flex", gap: 2, padding: "8px 10px", borderBottom: "1px solid var(--line-soft)", flex: "none", background: "var(--bg-1)" }}>
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{
            display: "flex", alignItems: "center", gap: 7, padding: "7px 13px", borderRadius: 8, border: "none",
            background: tab === t.key ? "var(--bg-3)" : "transparent",
            color: tab === t.key ? "var(--tx-0)" : "var(--tx-2)", fontWeight: 600, fontSize: 12.5,
          }}>
            <span style={{ color: tab === t.key ? `var(${t.mod})` : "var(--tx-3)", display: "flex" }}><Icon name={t.icon} size={15} /></span>
            {t.label}
          </button>
        ))}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: "auto", padding: 14 }}>
        {tab === "tech" && <TechPanel onSel={onSel} sel={sel} />}
        {tab === "cap" && <CapPanel onSel={onSel} sel={sel} time={time} />}
        {tab === "block" && <BlockPanel onSel={onSel} sel={sel} />}
        {tab === "search" && <SearchPanel onSel={onSel} sel={sel} />}
      </div>
    </Panel>
  );
}

export { ResultsWorkstation };

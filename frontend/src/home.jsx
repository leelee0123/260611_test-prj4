/* ============================================================
   대시보드 홈 — KPI · 처리 큐 · 최근 작업
   ============================================================ */
import { Icon, Btn, Panel, JobStatusPill, ReviewPill } from "./shared.jsx";

function SectionHeader({ icon, title, desc, right }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 13, padding: "16px 20px", flex: "none", borderBottom: "1px solid var(--line-soft)" }}>
      <div style={{ width: 36, height: 36, borderRadius: 9, background: "var(--bg-2)", border: "1px solid var(--line)", display: "grid", placeItems: "center", color: "var(--accent)", flex: "none" }}>
        <Icon name={icon} size={18} />
      </div>
      <div style={{ minWidth: 0 }}>
        <h1 style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: "-0.01em" }}>{title}</h1>
        {desc && <div style={{ fontSize: 12, color: "var(--tx-3)", marginTop: 1 }}>{desc}</div>}
      </div>
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 9 }}>{right}</div>
    </div>
  );
}

function HomeDashboard({ onOpenReport, onUpload }) {
  const D = window.DATA, s = D.jobStats;
  const processing = D.jobs.filter((j) => j.status === "처리중" || j.status === "대기");
  const recent = D.jobs;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", minHeight: 0 }}>
      <SectionHeader icon="home" title="대시보드" desc="방송 영상 분석 현황 · 2026-06-11"
        right={<Btn kind="primary" icon="upload" onClick={onUpload}>새 분석</Btn>} />
      <div className="vcol" style={{ flex: 1, minHeight: 0, overflow: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
        {/* KPI */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 11 }}>
          <KpiCard icon="inbox" label="오늘 처리" value={s.today} unit="건" />
          <KpiCard icon="reset" label="처리 중" value={s.processing} unit="건" accent="var(--accent)" spin />
          <KpiCard icon="clock" label="대기열" value={s.queued} unit="건" />
          <KpiCard icon="shield" label="금칙 검출" value={s.blockTotal} unit="건" accent="var(--sev-4)" />
          <KpiCard icon="warn" label="미검수" value={s.pendingReview} unit="건" accent="var(--warn)" />
          <KpiCard icon="archive" label="스토리지" value={s.storageTB} unit="TB" sub={`/ ${s.storageCapTB} TB`} />
        </div>

        {/* 처리 큐 */}
        <Panel title="처리 큐" icon="cpu" right={<span className="mono" style={{ fontSize: 11, color: "var(--tx-3)" }}>GPU 4 · 동시 2건</span>} style={{ flex: "none" }}>
          {processing.length === 0 ? (
            <div style={{ padding: "18px 0", textAlign: "center", color: "var(--tx-3)", fontSize: 12.5 }}>처리 중인 작업이 없습니다.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              {processing.map((j) => (
                <div key={j.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "11px 13px", background: "var(--bg-2)", border: "1px solid var(--line-soft)", borderRadius: 10 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: "var(--bg-inset)", border: "1px solid var(--line)", display: "grid", placeItems: "center", color: "var(--accent)", flex: "none" }}>
                    <Icon name="film" size={16} />
                  </div>
                  <div style={{ minWidth: 0, width: 230 }}>
                    <div className="mono" style={{ fontSize: 12.5, color: "var(--tx-0)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{j.file}</div>
                    <div style={{ fontSize: 11, color: "var(--tx-3)" }}>{j.program} · {j.durLabel}</div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ height: 6, borderRadius: 5, background: "var(--bg-inset)", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${j.progress * 100}%`, background: j.status === "대기" ? "var(--tx-3)" : "var(--accent)", borderRadius: 5, position: "relative" }}>
                        {j.status === "처리중" && <span style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, transparent, oklch(1 0 0 / .25), transparent)", animation: "scan 1.1s linear infinite" }} />}
                      </div>
                    </div>
                  </div>
                  <div style={{ width: 92, textAlign: "right" }}><JobStatusPill status={j.status} progress={j.progress} /></div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* 최근 작업 */}
        <Panel title="최근 분석 작업" icon="list" pad={false} style={{ flex: "none" }}
          right={<span style={{ fontSize: 11, color: "var(--tx-3)" }}>{recent.length}건</span>}>
          <JobsTable jobs={recent} onOpen={onOpenReport} />
        </Panel>
      </div>
    </div>
  );
}

function KpiCard({ icon, label, value, unit, sub, accent, spin }) {
  return (
    <div style={{ background: "var(--bg-1)", border: "1px solid var(--line-soft)", borderRadius: "var(--radius-lg)", padding: "13px 15px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 9 }}>
        <span style={{ color: accent || "var(--tx-2)", display: "flex", animation: spin ? "spin 1.4s linear infinite" : "none" }}><Icon name={icon} size={15} /></span>
        <span style={{ fontSize: 11.5, color: "var(--tx-2)" }}>{label}</span>
      </div>
      <div className="mono tnum" style={{ fontSize: 26, fontWeight: 600, color: accent || "var(--tx-0)", lineHeight: 1 }}>
        {value}<span style={{ fontSize: 13, color: "var(--tx-3)", marginLeft: 3, fontWeight: 500 }}>{unit}</span>
      </div>
      {sub && <div style={{ fontSize: 11, color: "var(--tx-3)", marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

/* 재사용 작업 테이블 */
function JobsTable({ jobs, onOpen }) {
  const cols = [
    { k: "id", label: "ID", w: 64 },
    { k: "program", label: "프로그램", w: 120 },
    { k: "file", label: "파일", w: 0 },
    { k: "durLabel", label: "길이", w: 70 },
    { k: "date", label: "수집 시각", w: 130 },
    { k: "status", label: "상태", w: 96 },
    { k: "block", label: "금칙", w: 78 },
    { k: "review", label: "검수", w: 80 },
  ];
  return (
    <div style={{ overflow: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
        <thead>
          <tr style={{ position: "sticky", top: 0, background: "var(--bg-1)", zIndex: 1 }}>
            {cols.map((c) => (
              <th key={c.k} style={{ textAlign: c.k === "block" ? "left" : "left", padding: "9px 12px", fontSize: 11, fontWeight: 600, color: "var(--tx-3)", borderBottom: "1px solid var(--line)", whiteSpace: "nowrap", width: c.w || "auto" }}>{c.label}</th>
            ))}
            <th style={{ width: 40, borderBottom: "1px solid var(--line)" }}></th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => {
            const openable = j.status === "완료";
            return (
              <tr key={j.id} className={openable ? "row-hover" : ""} onClick={() => openable && onOpen(j.id)}
                style={{ cursor: openable ? "pointer" : "default", borderBottom: "1px solid var(--line-soft)", opacity: j.status === "오류" ? 0.7 : 1 }}>
                <td className="mono" style={{ padding: "10px 12px", color: "var(--tx-2)" }}>{j.id}</td>
                <td style={{ padding: "10px 12px", color: "var(--tx-1)", whiteSpace: "nowrap" }}>{j.program}</td>
                <td className="mono" style={{ padding: "10px 12px", color: "var(--tx-0)", maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{j.file}</td>
                <td className="mono" style={{ padding: "10px 12px", color: "var(--tx-2)" }}>{j.durLabel}</td>
                <td className="mono" style={{ padding: "10px 12px", color: "var(--tx-3)", fontSize: 11.5, whiteSpace: "nowrap" }}>{j.date}</td>
                <td style={{ padding: "10px 12px" }}><JobStatusPill status={j.status} progress={j.progress} /></td>
                <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                  {j.block > 0 ? (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <span className="mono" style={{ color: "var(--tx-1)" }}>{j.block}</span>
                      {j.maxSev > 0 && <span style={{ width: 8, height: 8, borderRadius: 2, background: `var(--sev-${j.maxSev})` }} title={`최고 Lv.${j.maxSev}`} />}
                    </span>
                  ) : <span style={{ color: "var(--tx-3)" }}>—</span>}
                </td>
                <td style={{ padding: "10px 12px" }}><ReviewPill status={j.review} /></td>
                <td style={{ padding: "10px 12px", color: "var(--tx-3)" }}>{openable && <Icon name="chevron" size={15} />}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export { SectionHeader, HomeDashboard, JobsTable, KpiCard };

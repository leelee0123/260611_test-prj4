/* ============================================================
   DB 뷰어 — 산출 데이터 테이블 브라우저
   ============================================================ */
import { useState, useMemo, useEffect } from "react";
import { Icon, Panel, REVIEW_STYLE } from "./shared.jsx";
import { SectionHeader } from "./home.jsx";
import { api } from "./api.js";

function DBViewer({ backendUp }) {
  const D = window.DATA;
  const [tables, setTables] = useState(D.dbTables || []);
  const [active, setActive] = useState((D.dbTables && D.dbTables[0] && D.dbTables[0].id) || null);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (!backendUp) return;
    api.db().then((r) => {
      setTables(r.tables || []);
      setActive((a) => (r.tables || []).some((x) => x.id === a) ? a : (r.tables && r.tables[0] && r.tables[0].id) || null);
    }).catch(() => {});
  }, [backendUp]);

  const t = tables.find((x) => x.id === active) || tables[0];

  const rows = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return t.data;
    return t.data.filter((row) => row.some((cell) => String(cell).toLowerCase().includes(f)));
  }, [t, filter]);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", minHeight: 0 }}>
      <SectionHeader icon="db" title="DB 뷰어" desc="장면 메타데이터 · 자막 · 금칙 이벤트 · 라우드니스 통합 데이터베이스" />
      <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 14, padding: 16, minWidth: 0 }}>
        {/* 테이블 목록 */}
        <div style={{ width: 246, flex: "none", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 11, color: "var(--tx-3)", padding: "2px 4px", fontWeight: 600, letterSpacing: "0.03em" }}>테이블 {tables.length}</div>
          {tables.map((tb) => {
            const on = tb.id === active;
            return (
              <button key={tb.id} onClick={() => { setActive(tb.id); setFilter(""); }} style={{
                display: "flex", alignItems: "flex-start", gap: 10, padding: "11px 12px", textAlign: "left", width: "100%",
                background: on ? "var(--bg-2)" : "transparent", color: "inherit",
                border: `1px solid ${on ? "var(--accent-line)" : "var(--line-soft)"}`, borderRadius: 10,
              }}>
                <span style={{ color: on ? "var(--accent)" : "var(--tx-3)", display: "flex", marginTop: 1 }}><Icon name="db" size={15} /></span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, color: on ? "var(--tx-0)" : "var(--tx-1)" }}>{tb.name}</div>
                  <div style={{ fontSize: 10.5, color: "var(--tx-3)", marginTop: 2, lineHeight: 1.35 }}>{tb.desc}</div>
                  <div className="mono" style={{ fontSize: 10, color: "var(--tx-3)", marginTop: 3 }}>{tb.rows.toLocaleString()} rows</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* 테이블 내용 */}
        <Panel pad={false} style={{ flex: 1, minWidth: 0 }}>
          {/* 쿼리 바 */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 13px", borderBottom: "1px solid var(--line-soft)", flex: "none", background: "var(--bg-1)" }}>
            <div className="mono" style={{ fontSize: 12, color: "var(--tx-2)", whiteSpace: "nowrap" }}>
              <span style={{ color: "var(--mod-search)" }}>SELECT</span> * <span style={{ color: "var(--mod-search)" }}>FROM</span> <span style={{ color: "var(--tx-0)" }}>{t.name}</span>
            </div>
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, padding: "5px 11px", background: "var(--bg-2)", border: "1px solid var(--line)", borderRadius: 8, maxWidth: 320, marginLeft: "auto" }}>
              <Icon name="search" size={13} style={{ color: "var(--tx-3)" }} />
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="WHERE … 행 필터"
                style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--tx-0)", fontSize: 12, fontFamily: "var(--font-mono)" }} />
            </div>
            <span className="mono" style={{ fontSize: 11, color: "var(--tx-3)", whiteSpace: "nowrap" }}>{rows.length} / {t.data.length}</span>
          </div>
          {/* 그리드 */}
          <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
            <table className="mono" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ position: "sticky", top: 0, zIndex: 1 }}>
                  <th style={{ padding: "8px 10px", background: "var(--bg-2)", borderBottom: "1px solid var(--line)", borderRight: "1px solid var(--line-soft)", color: "var(--tx-3)", fontSize: 10.5, textAlign: "right", width: 46 }}>#</th>
                  {t.columns.map((c) => (
                    <th key={c} style={{ padding: "8px 12px", background: "var(--bg-2)", borderBottom: "1px solid var(--line)", color: "var(--tx-1)", fontSize: 11, fontWeight: 600, textAlign: "left", whiteSpace: "nowrap" }}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, ri) => (
                  <tr key={ri} className="row-hover" style={{ background: ri % 2 ? "var(--bg-inset)" : "transparent" }}>
                    <td style={{ padding: "7px 10px", color: "var(--tx-3)", textAlign: "right", borderRight: "1px solid var(--line-soft)", fontSize: 10.5 }}>{ri + 1}</td>
                    {row.map((cell, ci) => (
                      <td key={ci} style={{ padding: "7px 12px", color: cellColor(t.columns[ci], cell), borderBottom: "1px solid var(--line-soft)", whiteSpace: "nowrap", maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis" }}>
                        {renderCell(t.columns[ci], cell)}
                      </td>
                    ))}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={t.columns.length + 1} style={{ padding: "30px", textAlign: "center", color: "var(--tx-3)" }}>일치하는 행이 없습니다.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function cellColor(col, val) {
  const s = String(val);
  if (col === "severity" && s.startsWith("Lv.")) return `var(--sev-${s.slice(3)})`;
  if (col === "status") return val === "완료" ? "var(--ok)" : val === "처리중" ? "var(--accent)" : val === "오류" ? "var(--err)" : "var(--tx-2)";
  if (col === "review") return REVIEW_STYLE[val] ? REVIEW_STYLE[val].c : "var(--tx-1)";
  if (col === "corrected") return val === "Y" ? "var(--mod-cap)" : "var(--tx-3)";
  if (col === "gate") return val === "silent" ? "var(--tx-3)" : "var(--ok)";
  if (col.endsWith("_id") || col === "job_id") return "var(--tx-2)";
  return "var(--tx-0)";
}
function renderCell(col, val) {
  if (col === "max_sev" && val !== "-") return <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 7, height: 7, borderRadius: 2, background: `var(--sev-${val})` }} />{val}</span>;
  return String(val);
}

export { DBViewer };

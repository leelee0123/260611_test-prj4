/* ============================================================
   사이드바 네비게이션
   ============================================================ */
import { Icon } from "./shared.jsx";

const NAV = [
  { key: "home", label: "대시보드", icon: "home" },
  { key: "upload", label: "업로드", icon: "upload" },
  { key: "archive", label: "아카이브 검색", icon: "search" },
  { key: "report", label: "검수 리포트", icon: "layers" },
  { key: "db", label: "DB 뷰어", icon: "db" },
  { key: "eval", label: "검색 성능 평가", icon: "gauge" },
];

function Sidebar({ section, onNav, badges }) {
  return (
    <nav style={{
      width: 218, flex: "none", height: "100%", display: "flex", flexDirection: "column",
      background: "var(--bg-1)", borderRight: "1px solid var(--line-soft)",
    }}>
      {/* 브랜드 */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 16px 14px" }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: "var(--accent)", display: "grid", placeItems: "center", color: "oklch(0.16 0.02 250)", flex: "none" }}>
          <Icon name="film" size={18} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: "-0.01em", lineHeight: 1.1 }}>방송 영상 분석</div>
          <div style={{ fontSize: 10, color: "var(--tx-3)", marginTop: 1 }}>v4 · 병렬 검수 엔진</div>
        </div>
      </div>

      <div style={{ height: 1, background: "var(--line-soft)", margin: "0 12px 8px" }} />

      {/* 메뉴 */}
      <div style={{ flex: 1, overflow: "auto", padding: "2px 10px", display: "flex", flexDirection: "column", gap: 3 }}>
        {NAV.map((n) => {
          const on = section === n.key;
          const badge = badges[n.key];
          return (
            <button key={n.key} onClick={() => onNav(n.key)} style={{
              display: "flex", alignItems: "center", gap: 11, padding: "9px 11px", borderRadius: 9, border: "none",
              background: on ? "var(--accent-dim)" : "transparent",
              color: on ? "var(--accent)" : "var(--tx-1)", width: "100%", textAlign: "left",
              fontSize: 13, fontWeight: on ? 650 : 500, position: "relative",
            }} className={on ? "" : "nav-hover"}>
              {on && <span style={{ position: "absolute", left: 0, top: 8, bottom: 8, width: 3, borderRadius: 3, background: "var(--accent)" }} />}
              <span style={{ display: "flex", color: on ? "var(--accent)" : "var(--tx-2)" }}><Icon name={n.icon} size={17} /></span>
              <span style={{ flex: 1 }}>{n.label}</span>
              {badge != null && badge > 0 && (
                <span className="mono" style={{
                  fontSize: 10.5, fontWeight: 700, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 9,
                  display: "grid", placeItems: "center",
                  background: on ? "var(--accent)" : "var(--bg-3)", color: on ? "oklch(0.16 0.02 250)" : "var(--tx-1)",
                }}>{badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* 시스템 상태 */}
      <div style={{ padding: 12, borderTop: "1px solid var(--line-soft)" }}>
        <div style={{ background: "var(--bg-2)", border: "1px solid var(--line-soft)", borderRadius: 10, padding: "10px 12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 8 }}>
            <span style={{ width: 7, height: 7, borderRadius: 7, background: "var(--ok)", animation: "pulse-dot 1.8s infinite" }} />
            <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--tx-1)" }}>시스템 정상</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 10.5, color: "var(--tx-3)" }}>
            <Row k="GPU" v="4 / 4 가동" />
            <Row k="엔진" v="4종 정상" />
            <Row k="큐 지연" v="0.4s" />
          </div>
        </div>
      </div>
    </nav>
  );
}
function Row({ k, v }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between" }}>
      <span>{k}</span><span className="mono" style={{ color: "var(--tx-2)" }}>{v}</span>
    </div>
  );
}

export { Sidebar };

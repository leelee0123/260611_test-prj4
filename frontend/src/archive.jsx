/* ============================================================
   아카이브 검색 — 전체 영상 크로스 검색 (백엔드 API / 목업 폴백)
   ============================================================ */
import { useState, useEffect, useMemo } from "react";
import { Icon, SevChip, Thumb } from "./shared.jsx";
import { SectionHeader } from "./home.jsx";
import { api } from "./api.js";

const ARCHIVE_SEMANTIC = {
  "위험": ["폭력·충격", "흡연", "붕괴"], "사고": ["폭력·충격", "붕괴"],
  "흡연": ["흡연"], "담배": ["흡연"], "폭력": ["폭력·충격"],
  "상표": ["상표 노출"], "브랜드": ["상표 노출"], "로고": ["상표 노출"],
};
const TYPE_COLOR = { "자막": "--mod-cap", "금칙": "--mod-block", "장면": "--mod-search" };

function ArchiveSearch({ onOpenReport, backendUp }) {
  const D = window.DATA;
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("hybrid");
  const [typeF, setTypeF] = useState("전체");
  const [progF, setProgF] = useState("전체");
  const [results, setResults] = useState([]);
  const [programs, setPrograms] = useState(["전체"]);
  const [source, setSource] = useState({});

  const examples = ["위험한 사고 장면", "웃는 사람", "실내 인터뷰", "도심 거리", "음성 대사"];

  useEffect(() => {
    if (backendUp) api.programs().then((r) => setPrograms(["전체", ...(r.programs || [])])).catch(() => {});
    else setPrograms(["전체", ...Array.from(new Set((D.jobs || []).map((j) => j.program)))]);
  }, [backendUp]);

  // 클라이언트 폴백(목업) 검색
  const clientResults = useMemo(() => {
    const corpus = D.archiveCorpus || [];
    let pool = corpus.filter((e) => (typeF === "전체" || e.type === typeF) && (progF === "전체" || e.program === progF));
    const query = q.trim();
    if (!query) return pool.slice().sort((a, b) => b.sev - a.sev).slice(0, 12);
    const out = [];
    pool.forEach((e) => {
      let score = 0;
      if (e.text.includes(query) || (e.tags || []).some((t) => t.includes(query))) score = 1;
      if (mode !== "keyword") {
        const key = Object.keys(ARCHIVE_SEMANTIC).find((k) => query.toLowerCase().includes(k));
        if (key && ARCHIVE_SEMANTIC[key].some((st) => (e.tags || []).some((t) => t.includes(st)) || e.text.includes(st))) score = Math.max(score, 0.8);
      }
      if (score > 0) out.push({ ...e, score });
    });
    return out.sort((a, b) => b.score - a.score || b.sev - a.sev);
  }, [q, mode, typeF, progF, D.archiveCorpus]);

  // 백엔드 검색 (디바운스)
  useEffect(() => {
    if (!backendUp) { setResults(clientResults); return; }
    const id = setTimeout(() => {
      api.search({ q, mode, type: typeF, program: progF, limit: 40 })
        .then((r) => setResults(r.results || []))
        .catch(() => setResults([]));
    }, 220);
    return () => clearTimeout(id);
  }, [q, mode, typeF, progF, backendUp, clientResults]);

  const Chip = ({ active, onClick, children }) => (
    <button onClick={onClick} style={{ padding: "5px 12px", fontSize: 12, borderRadius: 999, fontWeight: 600, border: `1px solid ${active ? "var(--accent-line)" : "var(--line)"}`, background: active ? "var(--accent-dim)" : "var(--bg-2)", color: active ? "var(--accent)" : "var(--tx-2)" }}>{children}</button>
  );

  const total = backendUp ? results.length : clientResults.length;
  const list = backendUp ? results : clientResults;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", minHeight: 0 }}>
      <SectionHeader icon="search" title="아카이브 검색" desc={`키워드 + 의미 검색 · 출처·이유 표시${backendUp ? "" : " · (데모)"}`} />
      <div className="vcol" style={{ flex: 1, minHeight: 0, overflow: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
        {/* 검색 입력 */}
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, padding: "12px 15px", background: "var(--bg-1)", border: "1px solid var(--line)", borderRadius: 11 }}>
            <span style={{ color: "var(--accent)", display: "flex" }}><Icon name="search" size={18} /></span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="전체 아카이브에서 장면·자막·금칙을 검색…"
              style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--tx-0)", fontSize: 14.5, fontFamily: "inherit" }} />
            {q && <button onClick={() => setQ("")} style={{ background: "none", border: "none", color: "var(--tx-3)", display: "flex" }}><Icon name="x" size={16} /></button>}
          </div>
          <div style={{ display: "flex", background: "var(--bg-1)", borderRadius: 11, padding: 3, border: "1px solid var(--line)" }}>
            {[["keyword", "키워드"], ["vector", "의미"], ["hybrid", "하이브리드"]].map(([k, lb]) => (
              <button key={k} onClick={() => setMode(k)} style={{ padding: "7px 13px", fontSize: 12, borderRadius: 8, border: "none", fontWeight: 600, background: mode === k ? "var(--accent)" : "transparent", color: mode === k ? "oklch(0.16 0.02 250)" : "var(--tx-2)" }}>{lb}</button>
            ))}
          </div>
        </div>

        {/* 필터 */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11.5, color: "var(--tx-3)", marginRight: 2 }}>유형</span>
          {["전체", "자막", "금칙", "장면"].map((t) => <Chip key={t} active={typeF === t} onClick={() => setTypeF(t)}>{t}</Chip>)}
          <span style={{ width: 1, height: 18, background: "var(--line)", margin: "0 4px" }} />
          <span style={{ fontSize: 11.5, color: "var(--tx-3)", marginRight: 2 }}>프로그램</span>
          {programs.map((p) => <Chip key={p} active={progF === p} onClick={() => setProgF(p)}>{p || "—"}</Chip>)}
        </div>

        {/* 예시 */}
        {!q && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7, alignItems: "center" }}>
            <span style={{ fontSize: 11.5, color: "var(--tx-3)" }}>예시:</span>
            {examples.map((e) => (
              <button key={e} onClick={() => setQ(e)} style={{ padding: "5px 11px", fontSize: 11.5, borderRadius: 999, border: "1px solid var(--line)", background: "var(--bg-2)", color: "var(--tx-1)" }}>{e}</button>
            ))}
          </div>
        )}

        {/* 결과 */}
        <div style={{ fontSize: 12, color: "var(--tx-2)" }}>
          {q ? <><b style={{ color: "var(--tx-0)" }}>{total}</b>건 검색 · {mode === "keyword" ? "키워드" : mode === "vector" ? "의미" : "하이브리드"}</> : <>최근 색인된 주요 장면</>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {list.length === 0 && <div style={{ padding: "30px 0", textAlign: "center", color: "var(--tx-3)", fontSize: 13 }}>일치하는 결과가 없습니다.</div>}
          {list.map((r) => {
            const tc = TYPE_COLOR[r.type] || "--mod-search";
            return (
              <button key={r.id} onClick={() => onOpenReport(r.jobId, r.t)} className="row-hover" style={{ display: "flex", alignItems: "center", gap: 13, padding: "12px 14px", textAlign: "left", width: "100%", color: "inherit", background: "var(--bg-1)", border: "1px solid var(--line-soft)", borderRadius: 11, borderLeft: r.sev > 0 ? `3px solid var(--sev-${r.sev})` : "3px solid var(--line)" }}>
                <Thumb jobId={r.jobId} t={r.t} label={r.clock} style={{ width: 72, height: 44, borderRadius: 7 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 4 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: `var(${tc})`, background: `color-mix(in oklab, var(${tc}) 16%, transparent)`, padding: "2px 8px", borderRadius: 5 }}>{r.type}</span>
                    {r.sev > 0 && <SevChip lv={r.sev} size="sm" />}
                    {r.source && <span style={{ fontSize: 10, color: "var(--tx-3)", border: "1px solid var(--line)", padding: "1px 6px", borderRadius: 4 }}>{r.source}</span>}
                    <span style={{ fontSize: 11.5, color: "var(--tx-2)" }}>{r.program}</span>
                    <span className="mono" style={{ fontSize: 10.5, color: "var(--tx-3)" }}>{r.file}</span>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--tx-0)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.text}</div>
                  {r.reason && <div style={{ fontSize: 10.5, color: "var(--tx-3)", marginTop: 2 }}>{r.reason}</div>}
                </div>
                <div style={{ textAlign: "right", flex: "none" }}>
                  <div className="tc" style={{ fontSize: 12, color: "var(--tx-1)" }}>{r.tc}</div>
                  <div style={{ fontSize: 10.5, color: "var(--tx-3)", marginTop: 2 }}>리포트 열기 ›</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export { ArchiveSearch };

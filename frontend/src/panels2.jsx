/* ============================================================
   금칙 검수 패널 + 통합 검색 패널 + 산출물
   ============================================================ */

/* ---------- 3. 금칙 검수 ---------- */
import { useState, useMemo } from "react";
import { Icon, SEV, SevChip, Stat, Thumb } from "./shared.jsx";
import { SubHead } from "./panels.jsx";

function BlockPanel({ onSel, sel }) {
  const D = window.DATA, meta = D.blockMeta;
  const [sort, setSort] = useState("sev"); // sev | time
  const list = useMemo(() => {
    const arr = [...D.block];
    arr.sort((a, b) => sort === "sev" ? b.sev - a.sev || a.t - b.t : a.t - b.t);
    return arr;
  }, [sort]);
  const maxCount = Math.max(...meta.byLevel.map((l) => l.count), 1);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 9 }}>
        <Stat label="검출 건수" value={meta.flagged} unit="건" accent="var(--sev-4)" />
        <Stat label="스캔 프레임" value={meta.framesScanned} unit="장" sub={`${meta.interval}초 간격`} />
        <Stat label="최고 심각도" value="Lv.5" unit="" accent="var(--sev-5)" sub="폭력·충격" />
      </div>

      {/* 심각도 분포 */}
      <div style={{ background: "var(--bg-2)", border: "1px solid var(--line-soft)", borderRadius: 10, padding: "12px 14px" }}>
        <SubHead icon="shield" mod="--mod-block">심각도 분포</SubHead>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 64 }}>
          {meta.byLevel.map((l) => (
            <div key={l.lv} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
              <span className="mono tnum" style={{ fontSize: 12, fontWeight: 600, color: SEV[l.lv].c }}>{l.count}</span>
              <div style={{ width: "100%", height: `${(l.count / maxCount) * 40 + 4}px`, background: SEV[l.lv].c, borderRadius: "4px 4px 0 0", opacity: l.count ? 1 : 0.25 }} />
              <span className="mono" style={{ fontSize: 10, color: "var(--tx-3)" }}>Lv.{l.lv}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 10.5, color: "var(--tx-3)" }}>
          <span>경미</span><span style={{ flex: 1, height: 3, alignSelf: "center", margin: "0 8px", borderRadius: 3, background: "linear-gradient(90deg, var(--sev-1), var(--sev-3), var(--sev-5))" }} /><span>심각</span>
        </div>
      </div>

      {/* 정렬 토글 */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <SubHead icon="list" mod="--mod-block" noMargin>검출 항목</SubHead>
        <div style={{ marginLeft: "auto", display: "flex", background: "var(--bg-2)", borderRadius: 8, padding: 2, border: "1px solid var(--line-soft)" }}>
          {[["sev", "심각도순"], ["time", "시간순"]].map(([k, lb]) => (
            <button key={k} onClick={() => setSort(k)} style={{
              padding: "4px 11px", fontSize: 11.5, borderRadius: 6, border: "none",
              background: sort === k ? "var(--bg-3)" : "transparent", color: sort === k ? "var(--tx-0)" : "var(--tx-2)", fontWeight: 600,
            }}>{lb}</button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {list.map((b) => {
          const active = sel && sel.type === "block" && sel.id === b.id;
          return (
            <button key={b.id} onClick={() => onSel({ type: "block", id: b.id, t: b.t })}
              className="row-hover" style={{
                textAlign: "left", display: "flex", gap: 11, padding: "10px 12px", width: "100%", color: "inherit",
                background: active ? "var(--bg-3)" : "var(--bg-2)",
                border: `1px solid ${active ? SEV[b.sev].c : "var(--line-soft)"}`, borderRadius: 10,
                borderLeft: `3px solid ${SEV[b.sev].c}`,
              }}>
              {/* 위반 프레임 썸네일 */}
              <Thumb jobId={D.source && D.source.id} t={b.t} label={b.clock} borderColor={SEV[b.sev].c} style={{ width: 64, height: 40, borderRadius: 6 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                  <SevChip lv={b.sev} size="sm" />
                  <span style={{ fontSize: 12.5, fontWeight: 650, color: "var(--tx-0)" }}>{b.cat}</span>
                  <span className="mono" style={{ marginLeft: "auto", fontSize: 10, color: "var(--tx-3)" }}>{b.id}</span>
                </div>
                <div style={{ fontSize: 11.5, color: "var(--tx-2)", lineHeight: 1.45, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{b.reason}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5 }}>
                  <span style={{ fontSize: 10.5, color: SEV[b.sev].c, fontWeight: 600, background: SEV[b.sev].dim, padding: "1px 7px", borderRadius: 5 }}>{b.action}</span>
                  <span className="mono" style={{ fontSize: 10, color: "var(--tx-3)" }}>신뢰도 {(b.conf * 100).toFixed(0)}%</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 4. 통합 검색 ---------- */
const SEMANTIC = {
  "위험": { tags: ["붕괴", "사고 현장", "흡연"], hint: "심각/위험 장면" },
  "사고": { tags: ["붕괴", "사고 현장", "구조대"], hint: "사고 관련 장면" },
  "인터뷰": { tags: ["인터뷰", "주민 인터뷰"], hint: "인물 인터뷰" },
  "야외": { tags: ["야외", "침수 도로", "현장 리포트"], hint: "현장/야외" },
  "흡연": { tags: ["흡연"], hint: "흡연 장면" },
  "비": { tags: ["침수 도로", "야외"], hint: "비/침수" },
  "정부": { tags: ["정부 브리핑", "스튜디오"], hint: "정부/브리핑" },
};

function SearchPanel({ onSel, sel }) {
  const D = window.DATA;
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("semantic"); // keyword | semantic
  const examples = ["흡연 장면", "위험한 사고", "주민 인터뷰", "침수 도로", "정부 브리핑"];

  const results = useMemo(() => {
    const query = q.trim();
    if (!query) return [];
    const out = [];
    // 자막 키워드
    D.captions.forEach((c) => {
      if (c.text.includes(query) || c.raw.includes(query)) out.push({ kind: "자막", t: c.start, title: c.text, sub: "자막 #" + c.idx, mod: "--mod-cap", ref: { type: "cap", id: c.idx, t: c.start }, score: 1 });
    });
    // 금칙
    D.block.forEach((b) => {
      if (b.cat.includes(query) || b.reason.includes(query) || b.label.includes(query)) out.push({ kind: "금칙", t: b.t, title: b.cat + " · " + b.label, sub: "Lv." + b.sev, mod: "--mod-block", sev: b.sev, ref: { type: "block", id: b.id, t: b.t }, score: 1 });
    });
    // 장면 태그 (키워드)
    D.sceneTags.forEach((s) => {
      if (s.tags.some((t) => t.includes(query)) || s.desc.includes(query)) out.push({ kind: "장면", t: s.t, title: s.desc, sub: s.tags.join(" · "), mod: "--mod-search", ref: { type: "scene", id: s.t, t: s.t }, score: 0.9 });
    });
    // 의미 검색: 동의어 확장
    if (mode === "semantic") {
      const matchKey = Object.keys(SEMANTIC).find((k) => query.includes(k));
      if (matchKey) {
        const sem = SEMANTIC[matchKey];
        D.sceneTags.forEach((s) => {
          if (s.tags.some((t) => sem.tags.some((st) => t.includes(st)))) {
            if (!out.some((o) => o.t === s.t && o.kind === "장면"))
              out.push({ kind: "의미", t: s.t, title: s.desc, sub: "≈ " + sem.hint, mod: "--mod-search", ref: { type: "scene", id: s.t, t: s.t }, score: 0.8 });
          }
        });
        D.block.forEach((b) => {
          if (sem.tags.some((st) => b.cat.includes(st) || b.label.includes(st))) {
            if (!out.some((o) => o.t === b.t && o.kind === "금칙"))
              out.push({ kind: "의미", t: b.t, title: b.cat + " · " + b.label, sub: "≈ " + sem.hint, mod: "--mod-block", sev: b.sev, ref: { type: "block", id: b.id, t: b.t }, score: 0.7 });
          }
        });
      }
    }
    return out.sort((a, b) => a.t - b.t);
  }, [q, mode]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* 검색 입력 */}
      <div style={{ display: "flex", gap: 9, alignItems: "center" }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 9, padding: "10px 13px", background: "var(--bg-2)", border: "1px solid var(--line)", borderRadius: 10 }}>
          <span style={{ color: "var(--mod-search)", display: "flex" }}><Icon name="search" size={16} /></span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="키워드 또는 자연어로 장면을 검색…"
            style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--tx-0)", fontSize: 13.5, fontFamily: "inherit" }} />
          {q && <button onClick={() => setQ("")} style={{ background: "none", border: "none", color: "var(--tx-3)", display: "flex" }}><Icon name="x" size={15} /></button>}
        </div>
        <div style={{ display: "flex", background: "var(--bg-2)", borderRadius: 9, padding: 2, border: "1px solid var(--line-soft)" }}>
          {[["keyword", "키워드"], ["semantic", "의미 검색"]].map(([k, lb]) => (
            <button key={k} onClick={() => setMode(k)} style={{
              padding: "6px 12px", fontSize: 11.5, borderRadius: 7, border: "none", fontWeight: 600,
              background: mode === k ? "var(--mod-search)" : "transparent",
              color: mode === k ? "oklch(0.16 0.02 250)" : "var(--tx-2)",
            }}>{lb}</button>
          ))}
        </div>
      </div>

      {/* 예시 칩 */}
      {!q && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          <span style={{ fontSize: 11.5, color: "var(--tx-3)", alignSelf: "center" }}>예시:</span>
          {examples.map((e) => (
            <button key={e} onClick={() => setQ(e)} style={{
              padding: "5px 11px", fontSize: 11.5, borderRadius: 999, border: "1px solid var(--line)",
              background: "var(--bg-2)", color: "var(--tx-1)",
            }}>{e}</button>
          ))}
        </div>
      )}

      {/* 결과 */}
      {q && (
        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          <div style={{ fontSize: 11.5, color: "var(--tx-2)" }}>
            <b style={{ color: "var(--tx-0)" }}>{results.length}</b>건 · {mode === "semantic" ? "의미 + 키워드" : "키워드"} 검색
          </div>
          {results.length === 0 && (
            <div style={{ padding: "26px 0", textAlign: "center", color: "var(--tx-3)", fontSize: 12.5 }}>일치하는 장면이 없습니다.</div>
          )}
          {results.map((r, i) => {
            const active = sel && sel.type === r.ref.type && sel.id === r.ref.id;
            return (
              <button key={i} onClick={() => onSel(r.ref)} className="row-hover" style={{
                display: "flex", alignItems: "center", gap: 11, padding: "9px 12px", textAlign: "left", width: "100%", color: "inherit",
                background: active ? "var(--bg-3)" : "var(--bg-2)", border: `1px solid ${active ? `var(${r.mod})` : "var(--line-soft)"}`, borderRadius: 9,
              }}>
                <span className="tc" style={{ fontSize: 11.5, color: `var(${r.mod})`, width: 90, flex: "none" }}>{D.tc(r.t)}</span>
                <span style={{ fontSize: 9.5, fontWeight: 700, color: `var(${r.mod})`, background: `color-mix(in oklab, var(${r.mod}) 16%, transparent)`, padding: "2px 7px", borderRadius: 5, flex: "none", width: 38, textAlign: "center" }}>{r.kind}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: "var(--tx-0)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</span>
                <span style={{ fontSize: 10.5, color: "var(--tx-3)", flex: "none", maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.sub}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { BlockPanel, SearchPanel };

/* ============================================================
   업로드 화면 — 다중 파일/샘플 선택 → 큐 투입
   ============================================================ */
import { useState, useRef, useEffect } from "react";
import { Icon, Btn } from "./shared.jsx";
import { api } from "./api.js";

function UploadView({ onStart, backendUp }) {
  const D = window.DATA;
  const [drag, setDrag] = useState(false);
  const [staged, setStaged] = useState([]); // [{ key, name, file?, sample? }]
  const [samples, setSamples] = useState([]);
  const inputRef = useRef(null);

  useEffect(() => {
    if (backendUp) api.samples().then((r) => setSamples(r.samples || [])).catch(() => {});
  }, [backendUp]);

  const addFiles = (fileList) => {
    const items = Array.from(fileList || []).map((f, i) => ({ key: `f${Date.now()}_${i}_${f.name}`, name: f.name, file: f }));
    if (items.length) setStaged((s) => [...s, ...items]);
  };
  const toggleSample = (name) => {
    setStaged((s) => s.some((x) => x.sample === name)
      ? s.filter((x) => x.sample !== name)
      : [...s, { key: `s_${name}`, name, sample: name }]);
  };
  const remove = (key) => setStaged((s) => s.filter((x) => x.key !== key));

  const begin = () => {
    if (!staged.length) return;
    onStart({ files: staged.filter((s) => s.file).map((s) => s.file), samples: staged.filter((s) => s.sample).map((s) => s.sample) });
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, gap: 22 }}>
      <div style={{ textAlign: "center", maxWidth: 560 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "5px 12px", borderRadius: 999, border: "1px solid var(--line)", background: "var(--bg-1)", fontSize: 12, color: "var(--tx-2)", marginBottom: 18 }}>
          <span style={{ width: 7, height: 7, borderRadius: 7, background: backendUp ? "var(--ok)" : "var(--warn)", animation: "pulse-dot 1.6s infinite" }} />
          {backendUp ? "엔진 4종 대기 중 · 여러 영상 큐 처리 가능" : "백엔드 미연결 · 데모 모드"}
        </div>
        <h1 style={{ margin: "0 0 10px", fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em", color: "var(--tx-0)" }}>영상을 올리면 4가지를 동시에 분석합니다</h1>
        <p style={{ margin: 0, fontSize: 14.5, color: "var(--tx-2)", lineHeight: 1.6 }}>
          여러 파일을 한 번에 올리면 큐에 쌓여 순차로(동시 2건) 병렬 처리됩니다.
        </p>
      </div>

      {/* 드롭존 */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current && inputRef.current.click()}
        style={{ width: "min(680px, 92vw)", borderRadius: "var(--radius-lg)", border: `1.5px dashed ${drag ? "var(--accent)" : "var(--line-strong)"}`, background: drag ? "var(--accent-dim)" : "var(--bg-1)", padding: staged.length ? 16 : 44, transition: "all .18s ease", cursor: "pointer" }}>
        <input ref={inputRef} type="file" accept=".mp4,.mov,.mxf,.mkv,.avi" multiple style={{ display: "none" }} onChange={(e) => addFiles(e.target.files)} />
        {!staged.length ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, display: "grid", placeItems: "center", background: "var(--bg-2)", border: "1px solid var(--line)", color: "var(--accent)" }}>
              <Icon name="upload" size={26} />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: "var(--tx-0)" }}>영상 파일을 드래그하거나 클릭해 선택 (여러 개 가능)</div>
              <div style={{ fontSize: 12.5, color: "var(--tx-3)", marginTop: 5 }}>MP4 / MOV / MXF / MKV / AVI · 최대 80GB</div>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {staged.map((s) => (
              <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 11, padding: "8px 10px", background: "var(--bg-2)", border: "1px solid var(--line-soft)", borderRadius: 9 }}>
                <span style={{ color: "var(--accent)", display: "flex" }}><Icon name="film" size={16} /></span>
                <div className="mono" style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: "var(--tx-0)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</div>
                <span style={{ fontSize: 10.5, color: "var(--tx-3)" }}>{s.sample ? "샘플" : "업로드"}</span>
                <button onClick={(e) => { e.stopPropagation(); remove(s.key); }} style={{ background: "none", border: "none", color: "var(--tx-3)", display: "flex" }}><Icon name="x" size={14} /></button>
              </div>
            ))}
            <div style={{ fontSize: 11, color: "var(--tx-3)", textAlign: "center", marginTop: 2 }}>클릭해 더 추가</div>
          </div>
        )}
      </div>

      {/* 처리 항목 미리보기 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, width: "min(680px, 92vw)" }}>
        {(D.pipelines || []).map((p) => (
          <div key={p.key} style={{ background: "var(--bg-1)", border: "1px solid var(--line-soft)", borderRadius: "var(--radius)", padding: "12px 12px", display: "flex", flexDirection: "column", gap: 7 }}>
            <span style={{ color: `var(${p.mod})`, display: "flex" }}>
              <Icon name={p.key === "tech" ? "wave" : p.key === "cap" ? "caption" : p.key === "block" ? "shield" : "search"} size={18} />
            </span>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--tx-0)", lineHeight: 1.25 }}>{p.name}</div>
            <div style={{ fontSize: 11, color: "var(--tx-3)", lineHeight: 1.35 }}>{p.desc}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <Btn kind="primary" icon="play" disabled={!staged.length} onClick={begin} style={{ padding: "11px 22px", fontSize: 14 }}>
          분석 시작{staged.length > 1 ? ` (${staged.length}건)` : ""}
        </Btn>
        {staged.length > 0 && <Btn kind="quiet" onClick={() => setStaged([])}>모두 비우기</Btn>}
      </div>

      {/* 샘플 다중 선택 */}
      {backendUp && samples.length > 0 && (
        <div style={{ width: "min(680px, 92vw)", textAlign: "center" }}>
          <div style={{ fontSize: 11.5, color: "var(--tx-3)", marginBottom: 8 }}>샘플로 체험 (여러 개 선택 가능)</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7, justifyContent: "center" }}>
            {samples.map((s) => {
              const on = staged.some((x) => x.sample === s.name);
              return (
                <button key={s.name} onClick={() => toggleSample(s.name)} className="mono"
                  style={{ padding: "6px 11px", fontSize: 11, borderRadius: 8, border: `1px solid ${on ? "var(--accent-line)" : "var(--line)"}`, background: on ? "var(--accent-dim)" : "var(--bg-2)", color: on ? "var(--accent)" : "var(--tx-2)" }}>
                  {on ? "✓ " : ""}{s.name.length > 26 ? s.name.slice(0, 24) + "…" : s.name} · {s.size}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export { UploadView };

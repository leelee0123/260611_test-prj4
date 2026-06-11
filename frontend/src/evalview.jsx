/* ============================================================
   검색 시스템 성능 평가 조회
   ============================================================ */
import { useState, useEffect } from "react";
import { Icon, Panel } from "./shared.jsx";
import { SectionHeader } from "./home.jsx";
import { api } from "./api.js";

function EvalView({ backendUp }) {
  const D = window.DATA;
  const [E, setE] = useState(D.evalData);
  useEffect(() => { if (backendUp) api.eval().then(setE).catch(() => {}); }, [backendUp]);
  if (!E) return null;

  const fmtMetric = (m) => m.fmt === "ratio" ? (m.value * 100).toFixed(0) + "%" : m.value + "ms";
  const passed = (m) => m.fmt === "ratio" ? m.value >= m.target : m.value <= m.target;
  const hitRate = E.benchmark.filter((b) => b.hit).length / E.benchmark.length;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", minHeight: 0 }}>
      <SectionHeader icon="gauge" title="검색 성능 평가" desc={`${E.runId} · ${E.dataset}`}
        right={<span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12, color: "var(--ok)", fontWeight: 600 }}><span style={{ width: 8, height: 8, borderRadius: 8, background: "var(--ok)" }} />기준 통과</span>} />
      <div className="vcol" style={{ flex: 1, minHeight: 0, overflow: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
        {/* 핵심 지표 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 11 }}>
          {E.metrics.map((m) => {
            const ok = passed(m);
            return (
              <div key={m.key} style={{ background: "var(--bg-1)", border: "1px solid var(--line-soft)", borderRadius: "var(--radius-lg)", padding: "13px 15px" }}>
                <div style={{ fontSize: 11.5, color: "var(--tx-2)", marginBottom: 7 }}>{m.label}</div>
                <div className="mono tnum" style={{ fontSize: 24, fontWeight: 600, color: ok ? "var(--ok)" : "var(--warn)", lineHeight: 1 }}>{fmtMetric(m)}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 7, fontSize: 10.5, color: "var(--tx-3)" }}>
                  <Icon name={ok ? "check" : "warn"} size={11} style={{ color: ok ? "var(--ok)" : "var(--warn)" }} />
                  목표 {m.fmt === "ratio" ? (m.target * 100).toFixed(0) + "%" : m.target + "ms"}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 14 }}>
          {/* PR 곡선 */}
          <Panel title="Precision–Recall 곡선" icon="chart">
            <div style={{ display: "flex", gap: 16 }}>
              <PRCurve points={E.prCurve} />
              <div style={{ display: "flex", flexDirection: "column", gap: 10, justifyContent: "center", minWidth: 120 }}>
                <MiniStat label="AUC (PR)" value="0.92" />
                <MiniStat label="평균 Precision" value="0.91" />
                <MiniStat label="질의 수" value="240" />
              </div>
            </div>
          </Panel>

          {/* 인덱스 정보 */}
          <Panel title="벡터 인덱스" icon="db">
            <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
              {[
                ["임베딩 모델", E.index.model],
                ["벡터 차원", E.index.dim + " dim"],
                ["색인 벡터", E.index.vectors.toLocaleString()],
                ["인덱스 크기", E.index.sizeMB + " MB"],
                ["색인 영상", E.index.videos + " 편"],
              ].map(([k, v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: "1px solid var(--line-soft)" }}>
                  <span style={{ fontSize: 12.5, color: "var(--tx-2)" }}>{k}</span>
                  <span className="mono" style={{ fontSize: 12.5, color: "var(--tx-0)" }}>{v}</span>
                </div>
              ))}
              <div style={{ marginTop: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--tx-3)", marginBottom: 6 }}>
                  <span>응답시간 추이 (최근 16회)</span><span className="mono">p50 {E.metrics[4].value}ms</span>
                </div>
                <Sparkline data={E.latencySeries} />
              </div>
            </div>
          </Panel>
        </div>

        {/* 카테고리별 정확도 */}
        <Panel title="카테고리별 정확도" icon="layers" pad={false}>
          <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 11 }}>
            {E.perCategory.map((c) => (
              <div key={c.cat} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span style={{ width: 110, flex: "none", fontSize: 12.5, color: "var(--tx-1)" }}>{c.cat}</span>
                <Bar label="P" value={c.p} color="var(--mod-search)" />
                <Bar label="R" value={c.r} color="var(--mod-cap)" />
                <span className="mono" style={{ width: 64, textAlign: "right", fontSize: 11, color: "var(--tx-3)" }}>n={c.n}</span>
              </div>
            ))}
          </div>
        </Panel>

        {/* 벤치마크 질의 */}
        <Panel title="벤치마크 질의 결과" icon="search" pad={false}
          right={<span style={{ fontSize: 11.5, color: "var(--tx-2)" }}>적중률 <b className="mono" style={{ color: "var(--ok)" }}>{(hitRate * 100).toFixed(0)}%</b></span>}>
          <div style={{ overflow: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr>
                  {["질의", "기대 카테고리", "최상위 결과", "순위", "판정", "응답"].map((h, i) => (
                    <th key={h} style={{ textAlign: i >= 3 ? "center" : "left", padding: "9px 13px", fontSize: 11, fontWeight: 600, color: "var(--tx-3)", borderBottom: "1px solid var(--line)", whiteSpace: "nowrap", background: "var(--bg-1)", position: "sticky", top: 0 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {E.benchmark.map((b, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid var(--line-soft)" }}>
                    <td style={{ padding: "10px 13px", color: "var(--tx-0)" }}>{b.q}</td>
                    <td style={{ padding: "10px 13px" }}><span style={{ fontSize: 11, color: "var(--mod-search)", background: "color-mix(in oklab, var(--mod-search) 14%, transparent)", padding: "2px 8px", borderRadius: 5 }}>{b.expect}</span></td>
                    <td style={{ padding: "10px 13px", color: "var(--tx-2)" }}>{b.topHit}</td>
                    <td className="mono" style={{ padding: "10px 13px", textAlign: "center", color: b.rank <= 1 ? "var(--ok)" : b.rank <= 3 ? "var(--tx-1)" : "var(--warn)" }}>#{b.rank}</td>
                    <td style={{ padding: "10px 13px", textAlign: "center" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 600, color: b.hit ? "var(--ok)" : "var(--err)" }}>
                        <Icon name={b.hit ? "check" : "x"} size={13} />{b.hit ? "적중" : "실패"}
                      </span>
                    </td>
                    <td className="mono" style={{ padding: "10px 13px", textAlign: "center", color: "var(--tx-3)" }}>{b.lat}ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: "var(--tx-3)" }}>{label}</div>
      <div className="mono tnum" style={{ fontSize: 19, fontWeight: 600, color: "var(--tx-0)" }}>{value}</div>
    </div>
  );
}
function Bar({ label, value, color }) {
  return (
    <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8 }}>
      <span className="mono" style={{ fontSize: 10.5, color: "var(--tx-3)", width: 12 }}>{label}</span>
      <div style={{ flex: 1, height: 8, background: "var(--bg-inset)", borderRadius: 5, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${value * 100}%`, background: color, borderRadius: 5 }} />
      </div>
      <span className="mono tnum" style={{ fontSize: 11, color: "var(--tx-1)", width: 34, textAlign: "right" }}>{(value * 100).toFixed(0)}%</span>
    </div>
  );
}
function PRCurve({ points }) {
  const W = 280, H = 170, pad = 28;
  const x = (r) => pad + r * (W - pad - 8);
  const y = (p) => (H - pad) - ((p - 0.5) / 0.5) * (H - pad - 8);
  const path = points.map((pt, i) => `${i ? "L" : "M"}${x(pt.r).toFixed(1)},${y(pt.p).toFixed(1)}`).join(" ");
  return (
    <svg width={W} height={H} style={{ flex: "none" }}>
      {[0.5, 0.75, 1.0].map((g) => (
        <g key={g}>
          <line x1={pad} y1={y(g)} x2={W - 8} y2={y(g)} stroke="var(--line-soft)" strokeWidth="1" />
          <text x={pad - 6} y={y(g) + 3} textAnchor="end" fontSize="9" fill="var(--tx-3)" fontFamily="var(--font-mono)">{g.toFixed(2)}</text>
        </g>
      ))}
      {[0, 0.5, 1].map((g) => (
        <text key={g} x={x(g)} y={H - pad + 14} textAnchor="middle" fontSize="9" fill="var(--tx-3)" fontFamily="var(--font-mono)">{g}</text>
      ))}
      <text x={W / 2} y={H - 2} textAnchor="middle" fontSize="9.5" fill="var(--tx-3)">Recall</text>
      <path d={`${path} L${x(1)},${H - pad} L${x(0)},${H - pad} Z`} fill="color-mix(in oklab, var(--mod-search) 14%, transparent)" />
      <path d={path} fill="none" stroke="var(--mod-search)" strokeWidth="2" strokeLinejoin="round" />
      {points.map((pt, i) => <circle key={i} cx={x(pt.r)} cy={y(pt.p)} r="2.5" fill="var(--mod-search)" />)}
    </svg>
  );
}
function Sparkline({ data }) {
  const max = Math.max(...data), min = Math.min(...data);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 38 }}>
      {data.map((v, i) => {
        const h = 6 + ((v - min) / (max - min || 1)) * 28;
        return <div key={i} style={{ flex: 1, height: h, background: v > 50 ? "var(--warn)" : "var(--mod-search)", borderRadius: 2, opacity: 0.45 + 0.55 * (i / data.length) }} title={v + "ms"} />;
      })}
    </div>
  );
}

export { EvalView };

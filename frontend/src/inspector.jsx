/* ============================================================
   인스펙터 (선택 항목 상세) + 산출물 카드
   ============================================================ */

import { Panel, Icon, SEV, SevChip, StatusDot, STATUS, Btn, Thumb } from "./shared.jsx";

function Inspector({ sel, seek }) {
  return (
    <Panel title="인스펙터" icon="layers" style={{ flex: 1 }} pad={false}>
      <div style={{ flex: 1, minHeight: 0, overflow: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 14 }}>
        <InspectorDetail sel={sel} seek={seek} />
        <OutputsCard />
      </div>
    </Panel>
  );
}

function DetailRow({ k, v, c }) {
  return (
    <div style={{ display: "flex", gap: 10, padding: "6px 0", borderBottom: "1px solid var(--line-soft)" }}>
      <span style={{ fontSize: 12, color: "var(--tx-3)", width: 84, flex: "none" }}>{k}</span>
      <span className="mono" style={{ fontSize: 12, color: c || "var(--tx-1)", flex: 1, textAlign: "right" }}>{v}</span>
    </div>
  );
}

function InspectorDetail({ sel, seek }) {
  const D = window.DATA;
  if (!sel) return <Empty />;

  if (sel.type === "block") {
    const b = D.block.find((x) => x.id === sel.id);
    if (!b) return <Empty />;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <DetailHeader mod="--mod-block" badge={<SevChip lv={b.sev} />} title={b.cat} sub={b.id} />
        {/* 큰 위반 프레임 썸네일 */}
        <Thumb jobId={D.source && D.source.id} t={b.t} label={b.tc} borderColor={SEV[b.sev].c} style={{ width: "100%", aspectRatio: "16/9", borderRadius: 9 }} />
        <div style={{ background: SEV[b.sev].dim, border: `1px solid ${SEV[b.sev].c}`, borderRadius: 9, padding: "10px 12px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: SEV[b.sev].c, marginBottom: 4 }}>{b.action}</div>
          <div style={{ fontSize: 12.5, color: "var(--tx-1)", lineHeight: 1.5 }}>{b.reason}</div>
        </div>
        <div>
          <DetailRow k="대상" v={b.label} />
          <DetailRow k="카테고리" v={b.cat} />
          <DetailRow k="심각도" v={`Lv.${b.sev} · ${SEV[b.sev].label}`} c={SEV[b.sev].c} />
          <DetailRow k="타임코드" v={b.tc} />
          <DetailRow k="AI 신뢰도" v={`${(b.conf * 100).toFixed(0)}%`} c={b.conf > 0.9 ? "var(--ok)" : "var(--warn)"} />
        </div>
        <Btn kind="ghost" icon="play" onClick={() => seek(b.t, false)}>해당 프레임으로 이동</Btn>
      </div>
    );
  }

  if (sel.type === "cap") {
    const c = D.captions.find((x) => x.idx === sel.id);
    if (!c) return <Empty />;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <DetailHeader mod="--mod-cap" title={`자막 큐 #${c.idx}`} sub={`${c.tcStart} → ${c.tcEnd}`} />
        {c.corrected && (
          <div style={{ background: "var(--bg-2)", border: "1px solid var(--line-soft)", borderRadius: 9, padding: "10px 12px" }}>
            <div style={{ fontSize: 10.5, color: "var(--tx-3)", marginBottom: 3 }}>Whisper 원문</div>
            <div className="mono" style={{ fontSize: 12.5, color: "var(--tx-2)", textDecoration: "line-through", textDecorationColor: "var(--err)", lineHeight: 1.5 }}>{c.raw}</div>
            <div style={{ height: 1, background: "var(--line-soft)", margin: "9px 0" }} />
            <div style={{ fontSize: 10.5, color: "var(--mod-cap)", marginBottom: 3, fontWeight: 600 }}>AI 교정 결과</div>
            <div style={{ fontSize: 13.5, color: "var(--tx-0)", lineHeight: 1.5 }}>{c.text}</div>
          </div>
        )}
        {!c.corrected && (
          <div style={{ background: "var(--bg-2)", border: "1px solid var(--line-soft)", borderRadius: 9, padding: "10px 12px", fontSize: 13.5, color: "var(--tx-0)", lineHeight: 1.5 }}>{c.text}</div>
        )}
        <div>
          <DetailRow k="시작" v={c.tcStart} />
          <DetailRow k="종료" v={c.tcEnd} />
          <DetailRow k="길이" v={`${(c.end - c.start).toFixed(1)}s`} />
          <DetailRow k="신뢰도" v={`${(c.conf * 100).toFixed(0)}%`} c={c.conf > 0.9 ? "var(--ok)" : "var(--warn)"} />
          <DetailRow k="교정 여부" v={c.corrected ? "교정됨" : "원문 유지"} c={c.corrected ? "var(--mod-cap)" : "var(--tx-2)"} />
        </div>
        <Btn kind="ghost" icon="play" onClick={() => seek(c.start, false)}>구간 재생 위치로</Btn>
      </div>
    );
  }

  if (sel.type === "black" || sel.type === "freeze") {
    const arr = sel.type === "black" ? D.techQC.blacks : D.techQC.freezes;
    const b = arr[sel.id];
    if (!b) return <Empty />;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <DetailHeader mod="--mod-tech" badge={<StatusDot status={b.status} />} title={b.type} sub={sel.type === "black" ? "블랙 구간" : "프리즈 구간"} />
        <div style={{ width: "100%", aspectRatio: "16/9", borderRadius: 9, background: sel.type === "black" ? "#000" : "var(--bg-inset)", border: "1px solid var(--line)", display: "grid", placeItems: "center" }}>
          <span className="mono" style={{ fontSize: 11, color: "var(--tx-3)" }}>{sel.type === "black" ? "■ BLACK FRAME" : "❙❙ FREEZE"}</span>
        </div>
        <div>
          <DetailRow k="시작" v={D.tc(b.start)} />
          <DetailRow k="종료" v={D.tc(b.end)} />
          <DetailRow k="길이" v={`${(b.end - b.start).toFixed(1)}s`} c={b.status === "warn" ? "var(--warn)" : "var(--ok)"} />
          <DetailRow k="판정" v={STATUS[b.status].label} c={STATUS[b.status].c} />
        </div>
        {b.note && <div style={{ fontSize: 12, color: "var(--warn)", background: "var(--bg-2)", padding: "9px 11px", borderRadius: 8, border: "1px solid var(--line-soft)" }}>{b.note}</div>}
        <Btn kind="ghost" icon="play" onClick={() => seek(b.start, false)}>구간으로 이동</Btn>
      </div>
    );
  }

  if (sel.type === "scene") {
    const s = D.sceneTags.find((x) => x.t === sel.id);
    if (!s) return <Empty />;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <DetailHeader mod="--mod-search" title="장면 메타데이터" sub={s.tc} />
        <div style={{ fontSize: 13.5, color: "var(--tx-0)", lineHeight: 1.5 }}>{s.desc}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {s.tags.map((t) => (
            <span key={t} style={{ padding: "4px 10px", fontSize: 11.5, borderRadius: 999, background: "color-mix(in oklab, var(--mod-search) 14%, var(--bg-2))", color: "var(--mod-search)", border: "1px solid color-mix(in oklab, var(--mod-search) 30%, transparent)" }}>{t}</span>
          ))}
        </div>
        <Btn kind="ghost" icon="play" onClick={() => seek(s.t, false)}>장면으로 이동</Btn>
      </div>
    );
  }
  return <Empty />;
}

function DetailHeader({ mod, badge, title, sub }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      {badge}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 14.5, fontWeight: 650, color: "var(--tx-0)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</div>
        <div className="mono" style={{ fontSize: 11, color: "var(--tx-3)" }}>{sub}</div>
      </div>
    </div>
  );
}
function Empty() {
  return (
    <div style={{ padding: "30px 10px", textAlign: "center", color: "var(--tx-3)" }}>
      <div style={{ display: "inline-flex", color: "var(--tx-3)", marginBottom: 8 }}><Icon name="layers" size={26} /></div>
      <div style={{ fontSize: 12.5 }}>타임라인이나 리스트에서<br />항목을 선택하면 상세가 표시됩니다.</div>
    </div>
  );
}

/* ---------- 산출물 ---------- */
const OUT_ICON = { srt: "caption", smi: "caption", json: "json", report: "shield", archive: "archive" };
function OutputsCard({ compact }) {
  const D = window.DATA;
  return (
    <div style={{ background: "var(--bg-2)", border: "1px solid var(--line-soft)", borderRadius: 11, padding: 13, flex: compact ? 1 : "none", minWidth: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
        <span style={{ color: "var(--accent)", display: "flex" }}><Icon name="download" size={15} /></span>
        <span style={{ fontSize: 12.5, fontWeight: 650, color: "var(--tx-0)" }}>산출물</span>
        <span className="mono" style={{ marginLeft: "auto", fontSize: 10, color: "var(--tx-3)" }}>{D.searchMeta.archivePath}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 5, flex: 1, minHeight: 0, overflow: compact ? "auto" : "visible" }}>
        {D.outputs.map((o) => (
          <button key={o.name} className="row-hover"
            onClick={() => { const id = D.source && D.source.id; if (id) window.open(`/api/jobs/${id}/output/${encodeURIComponent(o.name)}`, "_blank"); }}
            style={{
            display: "flex", alignItems: "center", gap: 9, padding: "7px 9px", borderRadius: 8,
            background: "var(--bg-1)", border: "1px solid var(--line-soft)", color: "inherit", textAlign: "left", width: "100%",
          }}>
            <span style={{ color: "var(--tx-2)", display: "flex" }}><Icon name={OUT_ICON[o.kind] || "json"} size={14} /></span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="mono" style={{ fontSize: 11.5, color: "var(--tx-0)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.name}</div>
              <div style={{ fontSize: 10, color: "var(--tx-3)" }}>{o.type}</div>
            </div>
            <span className="mono" style={{ fontSize: 10, color: "var(--tx-3)" }}>{o.size}</span>
            <span style={{ color: "var(--tx-2)", display: "flex" }}><Icon name="download" size={13} /></span>
          </button>
        ))}
      </div>
    </div>
  );
}

export { Inspector, OutputsCard };

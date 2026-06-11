/* ============================================================
   처리 대시보드 — 4개 엔진 병렬 실시간 진행 (백엔드 SSE 연동)
   ============================================================ */
import { useState, useEffect, useRef } from "react";
import { Icon, Btn } from "./shared.jsx";
import { api } from "./api.js";

// 파이프라인별 로그 라인 (스트리밍 연출 — 진행률에 맞춰 노출)
const LOGTPL = {
  tech: ["스트림 디먹싱", "오디오 채널 분석", "라우드니스 측정 (LKFS)", "블랙/프리즈/무음 스캔", "기술 리포트 생성"],
  cap: ["오디오 추출", "음성 인식 (STT)", "AI 맞춤법·문장 교정", "타임코드 동기화", "SRT / SMI 출력"],
  block: ["1초 간격 프레임 추출", "연속 프레임 묶음 구성", "AI 비전 심의 판정", "심각도 Lv.1~5 분류", "금칙 리포트 생성"],
  search: ["장면 메타데이터 수집", "텍스트 임베딩 생성", "벡터 인덱싱", "키워드 역색인", "아카이브 구성"],
};
const ENGINE_KEYS = ["tech", "cap", "block", "search"];
const ENGINE_DEF = {
  tech: { name: "영상 기술 검수", desc: "오디오·라우드니스·블랙화면", mod: "--mod-tech", icon: "wave" },
  cap: { name: "자막 생성 + 교정", desc: "오디오 → STT → AI 교정", mod: "--mod-cap", icon: "caption" },
  block: { name: "금칙 검수", desc: "1초 프레임 + AI 심의 판정", mod: "--mod-block", icon: "shield" },
  search: { name: "통합 검색 색인", desc: "키워드 + 의미 임베딩", mod: "--mod-search", icon: "search" },
};

// 백엔드 미기동 시 시뮬레이션 완료 시점(ms)
const SIM_FINISH = { tech: 6200, cap: 9000, block: 12000, search: 8000 };
const SIM_TOTAL = 12400;

function emptyEngines() {
  const e = {};
  for (const k of ENGINE_KEYS) e[k] = { progress: 0, step: "대기", status: "idle" };
  return e;
}

function ProcessingDashboard({ jobIds = [], fileName, onDone, onAddJobs, layout }) {
  if (jobIds.length > 1) return <ProcessingQueue jobIds={jobIds} onDone={onDone} onAddJobs={onAddJobs} />;
  return <SingleProcessing jobId={jobIds[0]} fileName={fileName} onDone={onDone} onAddJobs={onAddJobs} layout={layout} />;
}

// 처리 도중 영상 추가 업로드 버튼
function AddVideosButton({ onAddJobs }) {
  const ref = useRef(null);
  const onPick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    try {
      const r = await api.uploadFiles(files);
      onAddJobs((r.jobs || []).map((j) => j.job_id));
    } catch (err) { alert("업로드 실패: " + err.message); }
  };
  return (
    <>
      <input ref={ref} type="file" accept=".mp4,.mov,.mxf,.mkv,.avi" multiple style={{ display: "none" }} onChange={onPick} />
      <Btn kind="ghost" icon="upload" onClick={() => ref.current && ref.current.click()}>영상 추가</Btn>
    </>
  );
}

function SingleProcessing({ jobId, fileName, onDone, onAddJobs, layout }) {
  const [engines, setEngines] = useState(emptyEngines());
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const startRef = useRef(performance.now());
  const advancedRef = useRef(false);

  // 경과 시간 표시용 타이머
  useEffect(() => {
    const id = setInterval(() => setElapsed((performance.now() - startRef.current) / 1000), 100);
    return () => clearInterval(id);
  }, []);

  // 백엔드 SSE 구독 (jobId 있으면) / 없으면 시뮬레이션
  useEffect(() => {
    if (jobId) {
      const es = api.subscribe(jobId, (msg) => {
        if (msg.engines) setEngines((prev) => ({ ...prev, ...msg.engines }));
        if (msg.done || msg.status === "완료" || msg.status === "오류") setDone(true);
      });
      // 초기 스냅샷 폴백
      fetch(`/api/jobs/${jobId}/progress`).then((r) => r.json()).then((s) => {
        if (s.engines) setEngines((prev) => ({ ...prev, ...s.engines }));
        if (s.done || s.status === "완료") setDone(true);
      }).catch(() => {});
      return () => es.close();
    }
    // 시뮬레이션 폴백
    let raf;
    const tick = () => {
      const t = performance.now() - startRef.current;
      const e = {};
      for (const k of ENGINE_KEYS) {
        const p = Math.min(1, t / SIM_FINISH[k]);
        e[k] = { progress: p, step: p >= 1 ? "완료" : "처리 중", status: p >= 1 ? "done" : "running" };
      }
      setEngines(e);
      if (t >= SIM_TOTAL) setDone(true); else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [jobId]);

  const overall = ENGINE_KEYS.reduce((a, k) => a + (engines[k]?.progress || 0), 0) / ENGINE_KEYS.length;
  const allDone = done || overall >= 0.999;
  const doneCount = ENGINE_KEYS.filter((k) => (engines[k]?.progress || 0) >= 1).length;

  // 완료 후 자동 진입
  useEffect(() => {
    if (allDone && !advancedRef.current) {
      advancedRef.current = true;
      const id = setTimeout(() => onDone(), 1100);
      return () => clearTimeout(id);
    }
  }, [allDone, onDone]);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", padding: 18, gap: 14, overflow: "hidden" }}>
      {/* 상단 요약 바 */}
      <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "14px 18px", background: "var(--bg-1)", border: "1px solid var(--line-soft)", borderRadius: "var(--radius-lg)", flex: "none" }}>
        <div style={{ position: "relative", width: 46, height: 46, flex: "none" }}>
          <svg width="46" height="46" viewBox="0 0 46 46" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="23" cy="23" r="19" fill="none" stroke="var(--bg-3)" strokeWidth="4" />
            <circle cx="23" cy="23" r="19" fill="none" stroke="var(--accent)" strokeWidth="4"
              strokeLinecap="round" strokeDasharray={2 * Math.PI * 19}
              strokeDashoffset={2 * Math.PI * 19 * (1 - overall)} style={{ transition: "stroke-dashoffset .2s linear" }} />
          </svg>
          <div className="mono tnum" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700 }}>
            {Math.round(overall * 100)}
          </div>
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 650 }}>{allDone ? "분석 완료" : "병렬 분석 진행 중"}</h2>
            {!allDone && <span style={{ width: 7, height: 7, borderRadius: 7, background: "var(--accent)", animation: "pulse-dot 1.1s infinite" }} />}
          </div>
          <div className="mono" style={{ fontSize: 12, color: "var(--tx-2)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fileName}</div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 22 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "var(--tx-3)" }}>경과 시간</div>
            <div className="mono tnum" style={{ fontSize: 18, fontWeight: 600 }}>{elapsed.toFixed(1)}<span style={{ fontSize: 12, color: "var(--tx-2)" }}>s</span></div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "var(--tx-3)" }}>엔진</div>
            <div className="mono tnum" style={{ fontSize: 18, fontWeight: 600 }}>{doneCount}<span style={{ fontSize: 12, color: "var(--tx-2)" }}>/4</span></div>
          </div>
          {onAddJobs && <AddVideosButton onAddJobs={onAddJobs} />}
          <Btn kind={allDone ? "primary" : "ghost"} icon={allDone ? "check" : "chevron"} onClick={() => onDone()}>
            {allDone ? "결과 보기" : "건너뛰고 결과로"}
          </Btn>
        </div>
      </div>

      {/* 4개 파이프라인 */}
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: layout === "stack" ? "1fr 1fr" : "repeat(4, 1fr)", gap: 12 }}>
        {ENGINE_KEYS.map((k) => (
          <PipelineCard key={k} ekey={k} engine={engines[k] || { progress: 0, step: "대기" }} />
        ))}
      </div>
    </div>
  );
}

function PipelineCard({ ekey, engine }) {
  const def = ENGINE_DEF[ekey];
  const steps = LOGTPL[ekey];
  const progress = engine.progress || 0;
  const done = progress >= 1 || engine.status === "done";
  const curStep = Math.min(steps.length - 1, Math.floor(progress * steps.length));
  const shownLogs = Math.min(steps.length, Math.ceil(progress * steps.length));
  const logRef = useRef(null);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [shownLogs]);

  return (
    <div style={{
      display: "flex", flexDirection: "column", minHeight: 0,
      background: "var(--bg-1)", border: `1px solid ${done ? "var(--line)" : "var(--line-soft)"}`,
      borderRadius: "var(--radius-lg)", overflow: "hidden",
      boxShadow: done ? "none" : `inset 0 0 0 1px color-mix(in oklab, var(${def.mod}) 10%, transparent)`,
    }}>
      <div style={{ padding: "12px 13px", borderBottom: "1px solid var(--line-soft)", flex: "none" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span style={{ width: 30, height: 30, borderRadius: 8, display: "grid", placeItems: "center", flex: "none", background: `color-mix(in oklab, var(${def.mod}) 16%, var(--bg-2))`, color: `var(${def.mod})` }}>
            <Icon name={def.icon} size={17} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12.5, fontWeight: 650, color: "var(--tx-0)", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{def.name}</div>
            <div style={{ fontSize: 10.5, color: "var(--tx-3)", marginTop: 1 }}>{def.desc}</div>
          </div>
          {done ? <span style={{ color: "var(--ok)", display: "flex" }}><Icon name="check" size={17} /></span>
            : <span style={{ color: `var(${def.mod})`, display: "flex", animation: "spin 1s linear infinite" }}><Icon name="reset" size={15} /></span>}
        </div>
        <div style={{ marginTop: 11, height: 5, borderRadius: 5, background: "var(--bg-3)", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${progress * 100}%`, background: done ? "var(--ok)" : `var(${def.mod})`, borderRadius: 5, transition: "width .2s linear", position: "relative" }}>
            {!done && <span style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, transparent, oklch(1 0 0 / .25), transparent)", animation: "scan 1.1s linear infinite" }} />}
          </div>
        </div>
        <div className="mono tnum" style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 10.5, color: "var(--tx-2)" }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "70%" }}>{done ? "완료" : engine.step}</span>
          <span>{Math.round(progress * 100)}%</span>
        </div>
      </div>

      <div style={{ padding: "10px 13px", display: "flex", flexDirection: "column", gap: 6, flex: "none" }}>
        {steps.map((s, si) => {
          const st = si < curStep || done ? "done" : si === curStep ? "active" : "idle";
          return (
            <div key={si} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, color: st === "idle" ? "var(--tx-3)" : "var(--tx-1)" }}>
              <span style={{ width: 14, height: 14, borderRadius: 7, flex: "none", display: "grid", placeItems: "center", border: st === "done" ? "none" : `1.5px solid ${st === "active" ? `var(${def.mod})` : "var(--line)"}`, background: st === "done" ? "var(--ok)" : "transparent", color: "oklch(0.16 0.02 250)" }}>
                {st === "done" && <Icon name="check" size={10} stroke={3} />}
                {st === "active" && <span style={{ width: 5, height: 5, borderRadius: 5, background: `var(${def.mod})`, animation: "pulse-dot 0.9s infinite" }} />}
              </span>
              {s}
            </div>
          );
        })}
      </div>

      <div ref={logRef} className="mono" style={{ margin: "0 11px 11px", padding: "9px 11px", flex: 1, minHeight: 64, background: "var(--bg-inset)", border: "1px solid var(--line-soft)", borderRadius: 8, fontSize: 10.5, lineHeight: 1.7, color: "var(--tx-2)", overflow: "auto" }}>
        {steps.slice(0, shownLogs).map((l, li) => (
          <div key={li} style={{ display: "flex", gap: 7 }}>
            <span style={{ color: `var(${def.mod})`, flex: "none" }}>›</span>
            <span style={{ color: li === shownLogs - 1 && !done ? "var(--tx-0)" : "var(--tx-2)" }}>{l}</span>
          </div>
        ))}
        {!done && <span style={{ display: "inline-block", width: 7, height: 13, background: `var(${def.mod})`, animation: "blink 1s step-end infinite", verticalAlign: "middle", marginLeft: 13 }} />}
      </div>
    </div>
  );
}

/* ---------- 다중 잡 큐 처리 뷰 ---------- */
function ProcessingQueue({ jobIds, onDone, onAddJobs }) {
  const [states, setStates] = useState({});
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(performance.now());
  const advancedRef = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setElapsed((performance.now() - startRef.current) / 1000), 200);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const subs = jobIds.map((jid) => api.subscribe(jid, (msg) => {
      setStates((prev) => ({ ...prev, [jid]: { ...prev[jid], ...msg } }));
    }));
    jobIds.forEach((jid) => {
      fetch(`/api/jobs/${jid}/progress`).then((r) => r.json())
        .then((s) => setStates((prev) => ({ ...prev, [jid]: { ...prev[jid], ...s } }))).catch(() => {});
    });
    return () => subs.forEach((es) => es.close());
  }, [jobIds]);

  const isDone = (s) => s && (s.done || s.status === "완료" || s.status === "오류");
  const doneCount = jobIds.filter((jid) => isDone(states[jid])).length;
  const allDone = jobIds.length > 0 && doneCount === jobIds.length;
  const overall = jobIds.reduce((a, jid) => {
    const e = states[jid]?.engines;
    const o = e ? ENGINE_KEYS.reduce((s, k) => s + (e[k]?.progress || 0), 0) / ENGINE_KEYS.length : 0;
    return a + o;
  }, 0) / (jobIds.length || 1);

  useEffect(() => {
    if (allDone && !advancedRef.current) {
      advancedRef.current = true;
      const id = setTimeout(() => onDone(), 1400);
      return () => clearTimeout(id);
    }
  }, [allDone, onDone]);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", padding: 18, gap: 14, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "14px 18px", background: "var(--bg-1)", border: "1px solid var(--line-soft)", borderRadius: "var(--radius-lg)", flex: "none" }}>
        <div style={{ position: "relative", width: 46, height: 46, flex: "none" }}>
          <svg width="46" height="46" viewBox="0 0 46 46" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="23" cy="23" r="19" fill="none" stroke="var(--bg-3)" strokeWidth="4" />
            <circle cx="23" cy="23" r="19" fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 19} strokeDashoffset={2 * Math.PI * 19 * (1 - overall)} style={{ transition: "stroke-dashoffset .2s linear" }} />
          </svg>
          <div className="mono tnum" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700 }}>{Math.round(overall * 100)}</div>
        </div>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 650 }}>{allDone ? "전체 분석 완료" : "큐 병렬 처리 중"}</h2>
            {!allDone && <span style={{ width: 7, height: 7, borderRadius: 7, background: "var(--accent)", animation: "pulse-dot 1.1s infinite" }} />}
          </div>
          <div style={{ fontSize: 12, color: "var(--tx-2)", marginTop: 2 }}>{jobIds.length}개 영상 · 동시 2건 처리</div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 22 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "var(--tx-3)" }}>경과 시간</div>
            <div className="mono tnum" style={{ fontSize: 18, fontWeight: 600 }}>{elapsed.toFixed(1)}<span style={{ fontSize: 12, color: "var(--tx-2)" }}>s</span></div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "var(--tx-3)" }}>완료</div>
            <div className="mono tnum" style={{ fontSize: 18, fontWeight: 600 }}>{doneCount}<span style={{ fontSize: 12, color: "var(--tx-2)" }}>/{jobIds.length}</span></div>
          </div>
          {onAddJobs && <AddVideosButton onAddJobs={onAddJobs} />}
          <Btn kind={allDone ? "primary" : "ghost"} icon={allDone ? "check" : "chevron"} onClick={() => onDone()}>{allDone ? "대시보드로" : "건너뛰기"}</Btn>
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, overflow: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
        {jobIds.map((jid, i) => <JobQueueCard key={jid} jobId={jid} idx={i} state={states[jid]} />)}
      </div>
    </div>
  );
}

function JobQueueCard({ jobId, idx, state }) {
  const engines = state?.engines || {};
  const status = state?.status || "대기";
  const done = state?.done || status === "완료" || status === "오류";
  const fileName = state?.fileName || jobId;
  const overall = ENGINE_KEYS.reduce((s, k) => s + (engines[k]?.progress || 0), 0) / ENGINE_KEYS.length;
  const active = ENGINE_KEYS.map((k) => engines[k]).find((e) => e && e.status === "running");

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", background: "var(--bg-1)", border: "1px solid var(--line-soft)", borderRadius: "var(--radius-lg)", flex: "none" }}>
      <div style={{ width: 30, height: 30, borderRadius: 8, background: "var(--bg-inset)", border: "1px solid var(--line)", display: "grid", placeItems: "center", color: done ? "var(--ok)" : "var(--accent)", flex: "none" }}>
        <Icon name={done ? "check" : "film"} size={15} />
      </div>
      <div style={{ width: 220, minWidth: 0 }}>
        <div className="mono" style={{ fontSize: 12, color: "var(--tx-0)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fileName}</div>
        <div style={{ fontSize: 10.5, color: "var(--tx-3)" }}>{done ? "완료" : active ? active.step : status}</div>
      </div>
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {ENGINE_KEYS.map((k) => {
          const e = engines[k] || { progress: 0 };
          const def = ENGINE_DEF[k];
          const ed = (e.progress || 0) >= 1;
          return (
            <div key={k}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, color: "var(--tx-3)", marginBottom: 3 }}>
                <span>{def.name.split(" ")[0]}</span><span className="mono">{Math.round((e.progress || 0) * 100)}%</span>
              </div>
              <div style={{ height: 4, borderRadius: 4, background: "var(--bg-3)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${(e.progress || 0) * 100}%`, background: ed ? "var(--ok)" : `var(${def.mod})`, borderRadius: 4, transition: "width .2s linear" }} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mono tnum" style={{ width: 44, textAlign: "right", fontSize: 13, fontWeight: 600, color: done ? "var(--ok)" : "var(--tx-1)" }}>{Math.round(overall * 100)}%</div>
    </div>
  );
}

export { ProcessingDashboard };

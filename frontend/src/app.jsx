/* ============================================================
   앱 루트 — 사이드바 네비게이션 + 섹션 라우터 + Tweaks
   백엔드 API 연동 (미기동 시 window.DATA 목업으로 폴백)
   ============================================================ */

import { useState, useEffect, useCallback } from "react";
import { useTweaks, TweaksPanel, TweakSection, TweakRadio, TweakColor } from "./tweaks-panel.jsx";
import { Sidebar } from "./nav.jsx";
import { SectionHeader, HomeDashboard } from "./home.jsx";
import { UploadView } from "./upload.jsx";
import { ProcessingDashboard } from "./dashboard.jsx";
import { ArchiveSearch } from "./archive.jsx";
import { ResultsWorkstation } from "./results.jsx";
import { DBViewer } from "./dbviewer.jsx";
import { EvalView } from "./evalview.jsx";
import { api, checkBackend } from "./api.js";

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "layout": "workstation",
  "accent": "#46AEE0",
  "procGrid": "row"
}/*EDITMODE-END*/;

const ACCENTS = ["#46AEE0", "#9B8CF0", "#46C9A8", "#E0A23B"];

function App() {
  const D = window.DATA;
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [section, setSection] = useState("home");
  const [processing, setProcessing] = useState(null);    // { jobId, fileName }
  const [jobId, setJobId] = useState(null);              // 리포트로 보는 영상
  const [reportTime, setReportTime] = useState(null);
  const [backendUp, setBackendUp] = useState(false);
  const [rev, setRev] = useState(0);                      // window.DATA 갱신 → 리렌더
  const bump = () => setRev((r) => r + 1);

  // 잡 목록/통계 로드 (백엔드)
  const loadJobs = useCallback(async () => {
    try {
      const { jobs, stats } = await api.jobs();
      window.DATA.jobs = jobs;
      window.DATA.jobStats = { ...window.DATA.jobStats, ...stats };
      bump();
      return jobs;
    } catch { return null; }
  }, []);

  // 최초: 백엔드 점검 후 데이터 로드
  useEffect(() => {
    (async () => {
      const up = await checkBackend();
      setBackendUp(up);
      if (up) {
        const jobs = await loadJobs();
        if (jobs && jobs.length && !jobId) setJobId(jobs[0].id);
      } else if (D.jobs?.length) {
        setJobId(D.jobs[0].id); // 목업 폴백
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const job = (D.jobs || []).find((j) => j.id === jobId) || (D.jobs || [])[0];

  // 리포트 열기 — 백엔드 상세를 window.DATA에 오버레이
  const openReport = useCallback(async (id, time) => {
    setReportTime(time != null ? time : null);
    if (backendUp) {
      try {
        const { report } = await api.job(id);
        Object.assign(window.DATA, report); // source/techQC/captions/block/... 덮어쓰기
      } catch { /* 폴백: 기존 window.DATA 유지 */ }
    }
    setJobId(id);
    bump();
    setSection("report");
  }, [backendUp]);

  // 분석 시작 — 다중 파일/샘플 업로드 → 큐 투입
  const startAnalysis = useCallback(async (payload) => {
    if (!backendUp) { // 폴백: 목업 단일 시뮬레이션
      setProcessing({ jobIds: [], fileName: "데모 영상", count: 1 });
      return;
    }
    try {
      const jobs = [];
      if (payload.files && payload.files.length) {
        const r = await api.uploadFiles(payload.files); jobs.push(...(r.jobs || []));
      }
      if (payload.samples && payload.samples.length) {
        const r = await api.uploadSamples(payload.samples); jobs.push(...(r.jobs || []));
      }
      if (!jobs.length) return;
      setProcessing({
        jobIds: jobs.map((j) => j.job_id),
        fileName: jobs.length === 1 ? jobs[0].file : `${jobs.length}개 영상`,
        count: jobs.length,
      });
    } catch (e) {
      alert("업로드 실패: " + e.message);
    }
  }, [backendUp]);

  // 처리 도중 추가 업로드 → 큐에 합류
  const addToQueue = useCallback((newIds) => {
    if (!newIds || !newIds.length) return;
    setProcessing((p) => {
      if (!p) return p;
      const jobIds = [...(p.jobIds || []), ...newIds];
      return { ...p, jobIds, count: jobIds.length, fileName: `${jobIds.length}개 영상` };
    });
  }, []);

  const finishAnalysis = useCallback(async (proc) => {
    setProcessing(null);
    await loadJobs();
    if (proc && proc.jobIds && proc.jobIds.length === 1) await openReport(proc.jobIds[0]);
    else setSection("home");
  }, [loadJobs, openReport]);

  const accentVars = {
    "--accent": t.accent,
    "--accent-dim": `color-mix(in oklab, ${t.accent} 16%, transparent)`,
    "--accent-line": `color-mix(in oklab, ${t.accent} 45%, transparent)`,
  };

  const stats = D.jobStats || {};
  const badges = { home: stats.processing, report: stats.pendingReview };

  let content;
  if (processing) {
    content = <ProcessingDashboard jobIds={processing.jobIds} fileName={processing.fileName}
      onDone={() => finishAnalysis(processing)} onAddJobs={addToQueue} layout={t.procGrid === "stack" ? "stack" : "row"} />;
  } else if (section === "home") {
    content = <HomeDashboard onOpenReport={(id) => openReport(id)} onUpload={() => setSection("upload")} />;
  } else if (section === "upload") {
    content = <UploadSection onStart={startAnalysis} backendUp={backendUp} />;
  } else if (section === "archive") {
    content = <ArchiveSearch onOpenReport={openReport} backendUp={backendUp} />;
  } else if (section === "report") {
    content = <ResultsWorkstation key={jobId} job={job} jobs={D.jobs || []}
      onSelectJob={(id) => openReport(id)} layout={t.layout}
      onReset={() => setSection("upload")} initialTime={reportTime} />;
  } else if (section === "db") {
    content = <DBViewer backendUp={backendUp} />;
  } else if (section === "eval") {
    content = <EvalView backendUp={backendUp} />;
  }

  return (
    <div style={{ height: "100%", display: "flex", ...accentVars }}>
      <Sidebar section={processing ? "upload" : section} onNav={(s) => { if (!processing) setSection(s); }} badges={badges} />
      <main style={{ flex: 1, minWidth: 0, height: "100%" }}>
        {content}
      </main>

      <TweaksPanel>
        <TweakSection label="검수 리포트 레이아웃" />
        <TweakRadio label="배치" value={t.layout}
          options={[{ value: "workstation", label: "워크스테이션" }, { value: "theater", label: "시어터" }, { value: "review", label: "리뷰" }]}
          onChange={(v) => setTweak("layout", v)} />
        <TweakSection label="처리 대시보드" />
        <TweakRadio label="엔진 배열" value={t.procGrid}
          options={[{ value: "row", label: "4열 가로" }, { value: "stack", label: "2×2 격자" }]}
          onChange={(v) => setTweak("procGrid", v)} />
        <TweakSection label="테마" />
        <TweakColor label="강조색" value={t.accent} options={ACCENTS} onChange={(v) => setTweak("accent", v)} />
      </TweaksPanel>
    </div>
  );
}

/* 업로드 섹션 래퍼 */
function UploadSection({ onStart, backendUp }) {
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", minHeight: 0 }}>
      <SectionHeader icon="upload" title="업로드" desc="방송 영상을 올려 4종 엔진으로 병렬 분석합니다" />
      <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        <UploadView onStart={onStart} backendUp={backendUp} />
      </div>
    </div>
  );
}

export default App;

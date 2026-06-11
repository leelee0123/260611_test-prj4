/* ============================================================
   처리 오케스트레이터 — 4엔진 병렬, 실패 격리, SSE 진행률
   엔진: tech(기술) · cap(자막) · block(금칙) · search(장면+색인)
   ============================================================ */
import path from "node:path";
import pLimit from "p-limit";
import { REVIEW_CONCURRENCY } from "../config.js";
import * as repo from "../repo.js";
import { publish } from "./progress.js";
import { runTechnical } from "./technical.js";
import { runSubtitle } from "./subtitle.js";
import { runScene } from "./scene.js";
import { runForbidden } from "./forbidden.js";
import { buildIndex } from "./index_build.js";
import { notifyComplete } from "../services/telegram.js";
import { writeOpsDoc } from "../services/opsdoc.js";

// 영상 간 병렬 (동시 처리 영상 수)
const jobLimit = pLimit(2);

const ENGINE_META = {
  tech: { name: "영상 기술 검수" },
  cap: { name: "자막 생성 + 교정" },
  block: { name: "금칙 검수" },
  search: { name: "통합 검색 색인" },
};

export function enqueue(job) {
  jobLimit(() => processJob(job)).catch((e) => {
    console.error("[orchestrator] 처리 실패", job.job_id, e);
    repo.updateJob(job.job_id, { status: "오류", error: e.message });
    publish(job.job_id, { status: "오류", error: e.message });
  });
}

async function processJob(job) {
  const jobId = job.job_id;
  repo.updateJob(jobId, { status: "처리중", progress: 0 });

  const engines = {};
  for (const k of Object.keys(ENGINE_META)) engines[k] = { key: k, name: ENGINE_META[k].name, progress: 0, step: "대기", status: "idle" };

  const pushAll = () => {
    const vals = Object.values(engines);
    const overall = vals.reduce((a, e) => a + e.progress, 0) / vals.length;
    repo.updateJob(jobId, { progress: overall });
    publish(jobId, { status: "처리중", fileName: job.file, engines, overall });
  };

  function makeStep(key, expected) {
    let done = 0;
    engines[key].status = "running";
    return (label) => {
      done++;
      engines[key].progress = Math.min(0.95, done / expected);
      if (label) engines[key].step = label;
      pushAll();
    };
  }
  function finishEngine(key, ok) {
    engines[key].progress = 1;
    engines[key].step = ok ? "완료" : "오류";
    engines[key].status = ok ? "done" : "error";
    pushAll();
  }

  pushAll();

  const ctx = {};
  let anyOk = false;

  // tech / cap / scene 병렬
  const techTask = (async () => {
    try {
      const r = await runTechnical(job, makeStep("tech", 3));
      repo.saveTechnical(jobId, r);
      repo.mergeMeta(jobId, { loudness: r.loudness, checks: r.checks, techSummary: r.summary });
      ctx.tech = r; anyOk = true; finishEngine("tech", true);
    } catch (e) { console.warn("[tech]", e.message); finishEngine("tech", false); }
  })();

  const capTask = (async () => {
    try {
      const r = await runSubtitle(job, makeStep("cap", 5));
      repo.saveCaptions(jobId, r.captions);
      repo.updateJob(jobId, { subtitle_source: r.source });
      repo.mergeMeta(jobId, { captionsMeta: r.meta });
      ctx.captions = r.captions; ctx.captionsMeta = r.meta; anyOk = true; finishEngine("cap", true);
    } catch (e) { console.warn("[cap]", e.message); finishEngine("cap", false); }
  })();

  const sceneTask = (async () => {
    try {
      const r = await runScene(job, makeStep("search", 10));
      repo.saveScenes(jobId, r.scenes);
      ctx.scenes = r.scenes; anyOk = true;
      engines.search.progress = 0.5; engines.search.step = "장면 분석 완료"; pushAll();
    } catch (e) { console.warn("[scene]", e.message); finishEngine("search", false); }
  })();

  // 금칙은 자막 컨텍스트 후 시작
  const blockTask = (async () => {
    try {
      await capTask; // 자막 컨텍스트 확보
      const r = await runForbidden(job, { captions: ctx.captions }, makeStep("block", 6));
      repo.saveBlocks(jobId, r.blocks);
      repo.mergeMeta(jobId, { blockMeta: r.meta });
      ctx.block = r; anyOk = true; finishEngine("block", true);
    } catch (e) { console.warn("[block]", e.message); finishEngine("block", false); }
  })();

  await Promise.allSettled([techTask, capTask, sceneTask, blockTask]);

  // 색인은 분석 완료 후 (search 엔진 후반부)
  try {
    const idx = await buildIndex(job, { captions: ctx.captions, scenes: ctx.scenes, blocks: ctx.block?.blocks }, (label) => {
      engines.search.progress = Math.min(0.95, 0.5 + 0.45);
      if (label) engines.search.step = label;
      pushAll();
    });
    repo.mergeMeta(jobId, { searchMeta: { keywordIndex: idx.keywordIndex, vectors: idx.vectors, archivePath: `/output/${path.basename(job.out_dir)}/` } });
    finishEngine("search", true);
  } catch (e) { console.warn("[index]", e.message); finishEngine("search", false); }

  const status = anyOk ? "완료" : "오류";
  repo.updateJob(jobId, { status, progress: 1, review: anyOk ? "미검수" : "미검수" });
  publish(jobId, { status, fileName: job.file, engines, overall: 1, done: true });

  if (status === "완료") {
    const finalJob = repo.getJob(jobId);
    try { writeOpsDoc(finalJob, ctx); } catch (e) { console.warn("[opsdoc]", e.message); }
    notifyComplete(finalJob, ctx).catch(() => {});
  }
}

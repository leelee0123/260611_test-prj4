/* ============================================================
   Express 서버 — 방송 영상 분석 백엔드
   ============================================================ */
import express from "express";
import { PORT, configSummary } from "./config.js";
import "./db.js"; // 스키마 초기화

const app = express();
app.use(express.json({ limit: "2mb" }));

// 요청 로깅 (간단)
app.use((req, _res, next) => {
  if (!req.path.startsWith("/events")) console.log(`${req.method} ${req.path}`);
  next();
});

// 헬스체크
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, ...configSummary(), time: new Date().toISOString() });
});

// 라우트 (단계적으로 추가됨)
import jobsRouter from "./routes/jobs.js";
import uploadRouter from "./routes/upload.js";
import searchRouter from "./routes/search.js";
import dbRouter from "./routes/db.js";
import evalRouter from "./routes/eval.js";
import { eventsHandler } from "./pipeline/progress.js";

app.use("/api/jobs", jobsRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/search", searchRouter);
app.use("/api/db", dbRouter);
app.use("/api/eval", evalRouter);
app.get("/events/:jobId", eventsHandler);

// 404 + 에러 핸들러
app.use("/api", (_req, res) => res.status(404).json({ error: "not found" }));
app.use((err, _req, res, _next) => {
  console.error("[error]", err);
  res.status(500).json({ error: err.message || "internal error" });
});

app.listen(PORT, () => {
  const s = configSummary();
  console.log(`\n방송 영상 분석 백엔드 :${PORT}`);
  console.log(`  OpenAI: ${s.openai} · 비전모델: ${s.visionModel}`);
  console.log(`  텔레그램: ${s.telegram} · 동시성: ${s.reviewConcurrency}`);
  console.log(`  저장소: ${s.storage}\n`);
});

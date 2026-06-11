/* ============================================================
   검색 — 크로스 영상 아카이브 검색
   ============================================================ */
import { Router } from "express";
import { db } from "../db.js";
import { searchArchive } from "../services/search.js";

const router = Router();

router.get("/programs", (_req, res) => {
  const rows = db.prepare("SELECT DISTINCT program FROM jobs WHERE program IS NOT NULL AND program != ''").all();
  res.json({ programs: rows.map((r) => r.program) });
});

router.get("/", async (req, res, next) => {
  try {
    const { q = "", mode = "hybrid", type = "전체", program = "전체" } = req.query;
    const limit = Math.min(80, parseInt(req.query.limit || "40", 10) || 40);
    const results = await searchArchive({ query: q, mode, type, program, limit });
    res.json({ results, count: results.length, mode });
  } catch (e) { next(e); }
});

export default router;

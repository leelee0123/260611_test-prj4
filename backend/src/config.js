/* ============================================================
   설정 로드 — .env.local + 모델 폴백 + 모킹 모드 판단
   API 키/토큰은 이 모듈을 통해서만 접근 (코드 하드코딩 금지)
   ============================================================ */
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// backend/src → 프로젝트 루트
export const PROJECT_ROOT = path.resolve(__dirname, "../..");
export const BACKEND_ROOT = path.resolve(__dirname, "..");

// .env.local 우선, 없으면 .env
for (const name of [".env.local", ".env"]) {
  const p = path.join(PROJECT_ROOT, name);
  if (fs.existsSync(p)) dotenv.config({ path: p });
}

const env = process.env;

// 키가 진짜 OpenAI 키 형태(sk-...)일 때만 실제 호출, 아니면 모킹
const rawKey = (env.OPENAI_API_KEY || "").trim();
export const OPENAI_API_KEY = rawKey;
export const MOCK_OPENAI = !/^sk-[A-Za-z0-9_-]{20,}/.test(rawKey);

// gpt-5.5 같은 무효 모델은 gpt-4o로 폴백 (실제 호출 실패 시에도 서비스가 재시도)
const FALLBACK_VISION_MODEL = "gpt-4o";
const configuredModel = (env.OPENAI_MODEL || "").trim();
const knownInvalid = /^gpt-5\.5/i.test(configuredModel) || configuredModel === "";
export const VISION_MODEL = knownInvalid ? FALLBACK_VISION_MODEL : configuredModel;
export const VISION_FALLBACK_MODEL = FALLBACK_VISION_MODEL;
export const STT_MODEL = "whisper-1";
export const EMBED_MODEL = "text-embedding-3-small";
export const EMBED_DIM = 1536;

// 텔레그램 — 토큰 없으면 no-op
const tgToken = (env.TELEGRAM_HTTP_API || "").trim();
const tgChat = (env.TELEGRAM_CHAT_ID || "").trim();
export const TELEGRAM_TOKEN = tgToken;
export const TELEGRAM_CHAT_ID = tgChat;
export const MOCK_TELEGRAM = !(tgToken && tgChat && /^\d+:[A-Za-z0-9_-]+$/.test(tgToken));

// 프레임별 금칙 판정 동시 호출 수
export const REVIEW_CONCURRENCY = Math.max(1, parseInt(env.REVIEW_CONCURRENCY || "3", 10) || 3);

export const PORT = parseInt(env.PORT || "3001", 10);

// 저장 경로
export const STORAGE_ROOT = path.join(PROJECT_ROOT, "storage");
export const OUTPUT_ROOT = path.join(STORAGE_ROOT, "output");
export const UPLOAD_ROOT = path.join(STORAGE_ROOT, "uploads");
export const DB_PATH = path.join(STORAGE_ROOT, "db.sqlite");
export const RULES_PATH = path.join(PROJECT_ROOT, "rules", "금칙기준.md");

// 디렉터리 보장
for (const d of [STORAGE_ROOT, OUTPUT_ROOT, UPLOAD_ROOT]) {
  fs.mkdirSync(d, { recursive: true });
}

export function configSummary() {
  return {
    port: PORT,
    openai: MOCK_OPENAI ? "mock (키 없음/무효)" : "live",
    visionModel: VISION_MODEL,
    telegram: MOCK_TELEGRAM ? "no-op (토큰 없음)" : "live",
    reviewConcurrency: REVIEW_CONCURRENCY,
    storage: STORAGE_ROOT,
  };
}

# 방송 영상 분석 시스템 — Backend

Node.js(Express) + 내장 SQLite(`node:sqlite`) + FFmpeg + OpenAI 기반 영상 분석 백엔드.

## 실행

```bash
npm install
npm run dev      # node --watch, http://localhost:3001
npm start
```

`.env.local`(프로젝트 루트)에서 키를 읽습니다. 키가 없거나 무효면 **결정적 모킹**으로 폴백해 비용 없이 전체 파이프라인이 동작합니다.

| 변수 | 용도 |
|------|------|
| `OPENAI_API_KEY` | STT(whisper-1) · 비전 · 임베딩 |
| `OPENAI_MODEL` | 비전 모델 (무효 시 `gpt-4o` 폴백) |
| `TELEGRAM_HTTP_API`, `TELEGRAM_CHAT_ID` | 완료 알림 (없으면 no-op) |
| `REVIEW_CONCURRENCY` | 금칙 판정 동시 호출 수 (기본 3) |
| `PORT` | 기본 3001 |

## 파이프라인 (영상 내 4엔진 병렬, 실패 격리)

1. **기술 검수** — ffmpeg `blackdetect`/`freezedetect`/`silencedetect` + `astats` + `ebur128`(라우드니스 시계열·통합·트루피크)
2. **자막** — 내장 자막 추출 또는 `whisper-1` STT → AI 교정(원본→교정 보존) → SRT/SMI
3. **장면 분석** — 대표 프레임 → 비전 설명·태그 (검색용)
4. **금칙 검수** — 1초 간격 프레임 + 연속 2~3장 묶음 + 구간 대사 근거 → 비전 심의 판정(`rules/금칙기준.md`) → `report.json`·`violations.csv`
5. **색인** — 키워드(FTS5) + 의미 임베딩(`text-embedding-3-small`)

진행률은 `/events/:jobId` (SSE)로 실시간 스트리밍. 영상 간에도 병렬 처리(`p-limit`).

## API

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/api/health` | 상태·설정 요약 |
| GET | `/api/jobs` | 잡 목록 + 통계 |
| GET | `/api/jobs/:id` | 상세 리포트(프런트 형태) |
| GET | `/api/jobs/:id/progress` | 진행 스냅샷 |
| PATCH | `/api/jobs/:id/review` | 검수 상태 변경 |
| DELETE | `/api/jobs/:id` | 삭제(처리 중 거부, 캐스케이드) |
| POST | `/api/jobs/:id/opsdoc` | 운영절차서 재생성 |
| GET | `/api/jobs/:id/output/:name` | 산출물 다운로드 |
| POST | `/api/upload` | 파일 업로드(multipart `video`) |
| GET/POST | `/api/upload/samples`, `/api/upload/sample` | 샘플 목록·처리 |
| GET | `/api/search` | 검색 hybrid/keyword/vector/filter |
| GET | `/api/db` | DB 테이블 브라우저 |
| GET | `/api/eval` | 검색 성능 평가(실측) |
| GET | `/events/:jobId` | 진행률 SSE |

## 저장소

- `storage/db.sqlite` — 메타 + FTS5 + 임베딩(BLOB)
- `storage/output/YYYYMMDD_<jobId>/` — 자막·프레임·report.json·violations.csv·운영절차서.md
- `storage/uploads/` — 업로드 원본

재시작 후에도 SQLite로 모든 데이터가 유지됩니다.

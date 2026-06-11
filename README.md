# 방송 영상 아카이브 & 검수 시스템

영상을 올리면 자동으로 분석·저장하고, 자연어로 검색하며, 방영 전 금칙 검수까지 처리하는 웹 서비스. (PRD: `PRD_영상아카이브검수시스템.md`)

- **프런트엔드** — Vite + React, 다크 모드 관제실 워크스테이션 (`frontend/`)
- **백엔드** — Node.js(Express) + SQLite + FFmpeg + OpenAI (`backend/`)

## 데모

![인트로](intro/out/intro.gif)

> Remotion으로 제작한 30초 이내 모션그래픽 인트로. 소스는 `intro/`, 재생성은 `cd intro && npm run render`.

## 빠른 시작

```bash
# 1) 백엔드 (http://localhost:3001)
cd backend && npm install && npm run dev

# 2) 프런트엔드 (http://localhost:5173)
cd frontend && npm install && npm run dev
```

브라우저에서 http://localhost:5173 접속. 프런트는 `/api`·`/events`를 백엔드로 프록시합니다.
백엔드가 꺼져 있어도 프런트는 목업 데이터로 동작합니다(디자인 확인용).

## 환경변수 (`.env.local`, 루트)

`OPENAI_API_KEY`, `OPENAI_MODEL`, `TELEGRAM_HTTP_API`, `TELEGRAM_CHAT_ID`, `REVIEW_CONCURRENCY`.
키가 없거나 무효하면 백엔드가 **결정적 모킹**으로 폴백해 비용 없이 전체 파이프라인이 동작합니다.

## 6개 섹션

대시보드 · 업로드(→실시간 처리 대시보드→리포트) · 아카이브 검색(키워드+의미) · 검수 리포트(타임라인+인스펙터) · DB 뷰어 · 검색 성능 평가.

## 처리 흐름

업로드 → (기술 검수 · 자막 STT/교정 · 장면 분석 · 금칙 검수) 병렬 → 색인 → 텔레그램 알림 + 운영절차서 출력.
금칙 판정 기준은 `rules/금칙기준.md`로 외부화되어 있어, 파일만 수정하면 다음 영상부터 즉시 반영됩니다.

## 구조

```
frontend/   Vite + React (UI)
backend/    Express API + 처리 파이프라인 (자세한 내용은 backend/README.md)
rules/      금칙기준.md (외부화된 판정 기준)
storage/    SQLite DB · 업로드 · 산출물 (gitignore)
samples/    테스트 영상
docs/       설계 문서
```

## 스크린샷 (실행 화면)

| 화면 | |
|------|--|
| 대시보드 | ![dashboard](docs/screenshots/01-dashboard.png) |
| 아카이브 검색 (키워드+의미) | ![archive](docs/screenshots/03-archive-search.png) |
| 검수 리포트 · 금칙 검수 | ![report-block](docs/screenshots/04-report-block.png) |
| 검수 리포트 · 자막(원문↔교정) | ![report-caption](docs/screenshots/06-report-caption.png) |
| DB 뷰어 | ![db](docs/screenshots/08-db-viewer.png) |
| 검색 성능 평가 | ![eval](docs/screenshots/09-eval.png) |

전체 화면은 `docs/screenshots/` 참고 (업로드 · 기술 검수 탭 · 통합 검색 탭 포함).

## 비고

- `samples/`(테스트 영상)와 `.env.local`(비밀키)은 저장소에 포함되지 않습니다. 환경변수는 `.env.example` 참고.
- 모든 분석 데이터는 SQLite(`storage/`)에 영속됩니다.

설계 문서: `docs/superpowers/specs/2026-06-11-backend-video-analysis-design.md`

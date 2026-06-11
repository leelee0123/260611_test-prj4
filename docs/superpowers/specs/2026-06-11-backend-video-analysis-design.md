# 설계 문서 — 방송 영상 아카이브 & 검수 시스템 (백엔드 + 프런트 연동)

**작성일** 2026-06-11 · **기반** `PRD_영상아카이브검수시스템.md` v1.1

## 확정 스택

| 영역 | 선택 |
|------|------|
| 백엔드 런타임 | Node.js (Express, ESM) |
| AI 처리 | OpenAI API 전용 — STT `whisper-1`, 비전 `OPENAI_MODEL`(무효 시 `gpt-4o`), 임베딩 `text-embedding-3-small` |
| 저장소 | SQLite(`better-sqlite3`) + FTS5 키워드 + 임베딩 BLOB 브루트포스 코사인 |
| 호출 정책 | 실제 호출 + 결정적 모킹 폴백 (키/모델 무효 시 비용 없이 전체 파이프라인 구동) |
| 미디어 | FFmpeg/ffprobe (시스템 설치본, child_process) |

## 1. 아키텍처

별도 두 프로세스. 프런트(Vite :5173)는 `server.proxy`로 `/api`·`/events`를 백엔드(:3001)로 프록시.

```
브라우저(React) ──REST/SSE──▶ Node(Express) ──▶ FFmpeg / OpenAI / SQLite / storage
```

- 처리 워커: 인메모리 큐 + `p-limit` 동시성(영상 간/영상 내 병렬), 단계 실패 격리.
- 진행률: 잡별 SSE 채널(`/events/:jobId`)로 단계명+% 스트리밍.

## 2. 폴더 구조

```
backend/src/
  server.js config.js db.js
  pipeline/  probe technical subtitle scene forbidden index_build index(오케스트레이터)
  services/  openai telegram search
  routes/    jobs upload search db eval
storage/output/YYYYMMDD_<jobId>/   영상·frames·SRT/SMI·report.json·violations.csv
rules/금칙기준.md                   금칙 기준(외부화)
```

## 3. 데이터 모델 (SQLite)

프런트 DB 뷰어/리포트와 동일 컬럼:

- `jobs`(job_id, program, file, duration, status, progress, block_cnt, max_sev, review, size, created_at, error, paths…)
- `block_events`(event_id, job_id, tc, t_sec, category, severity, confidence, action, reason, label, frame_path)
- `captions`(cue_id, job_id, t_in, t_out, tc_in, tc_out, raw, text, corrected, conf)
- `scene_metadata`(scene_id, job_id, t_sec, tc, tags, desc, frame_path)
- `loudness_samples`(sample_id, job_id, t_sec, momentary_lkfs, gate)
- `tech_findings`(job_id, kind[black|freeze|silence|clip], start, end, note, status)
- `embeddings`(id, job_id, ref_type, ref_id, t_sec, text, vector BLOB, dim)
- `captions_fts`, `scenes_fts` (FTS5 가상 테이블)

## 4. 처리 파이프라인

업로드 → 잡 생성 → 영상 내 병렬 단계(실패 격리):

1. **자막**: 내장 자막 탐지(ffprobe), 있으면 추출 / 없으면 ffmpeg 16k mono → `whisper-1` → AI 교정(원본→교정 보존) → SRT·SMI
2. **장면 분석**: 대표 프레임(장면 전환 또는 N초 간격) → 비전 설명 → scene_metadata
3. **기술 검토**: ffmpeg `silencedetect`/`blackdetect`/`freezedetect` + 라우드니스(`ebur128`) 시계열
4. **금칙 검수**: 1초 간격 프레임 → 2~3장 묶음 + 구간 자막/소리 근거 → 비전 판정(8종, Lv0~5, `rules/금칙기준.md`) → report.json·violations.csv
5. **색인**(분석 후): FTS5 + 임베딩

각 단계 진행률 SSE. 프레임 처리 실패 시 `정상` 처리 후 계속. 영상 간 동시 처리.

**금칙 카테고리(8종)**: 성표현·폭력·충격혐오·유해행위·인격권·차별증오·아동청소년·광고저작권. **심각도**: 0 통과 / 1–2 주의 / 3 경고(검토필요) / 4–5 방영불가. 경계 사례는 `검토필요`.

## 5. 검색 · 알림 · 삭제

- **검색 4모드**: hybrid(기본, 키워드+벡터 합산) / keyword(FTS5) / vector(코사인) / filter(날짜·카테고리·프로그램·유형). 결과: 장면 썸네일 + 출처(keyword/vector/both) + 이유.
- **텔레그램**: 완료 시 요약 전송 (키 없으면 no-op).
- **삭제**: 영상+리포트+색인+프레임 캐스케이드. 처리 중 영상 삭제 불가. 확인 필요.

## 6. 모킹 폴백

`services/openai.js`가 키 유효성·모델 가용성 점검 → 실패 시 **seed 기반 결정적 모킹**(영상 id+t로 시드)으로 폴백. 키/비용 없이도 파이프라인 완주 + UI 충전. `gpt-5.5` 무효 시 `gpt-4o` 자동 폴백. 텔레그램도 동일.

## 7. 프런트 연동

`src/data.js` 목업 → `src/api.js` 클라이언트로 교체. 6개 섹션이 실제 API fetch. 백엔드 미기동 시 목업으로 graceful fallback(디자인 항상 보장). 데이터 형태는 기존 `window.DATA` 스키마 유지(컴포넌트 수정 최소화).

## 8. 마일스톤 (PRD 9장)

- **M1 뼈대**: backend 스캐폴드 · SQLite 스키마 · config/mock · 헬스체크 · Vite proxy
- **M2 업로드·파이프라인**: 업로드 API · 기술검토 · STT/교정 · 장면 · 병렬 · DB저장 · SSE
- **M3 금칙·검색**: 금칙 판정(rules 외부화) · 4모드 검색 · 임베딩 색인
- **M4 시각화 연동**: 프런트 6개 섹션 실제 API 연결
- **M5 알림·운영문서**: 텔레그램 · 운영절차서.md 출력

각 마일스톤 동작 검증 후 진행.

## 보안

API 키·토큰은 `.env.local`에서만 로드. 코드/리포지토리에 하드코딩 금지. 프런트는 키 직접 접근 불가(백엔드 경유).

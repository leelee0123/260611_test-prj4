# 방송 영상 분석 시스템 — Frontend

다크 모드 관제실 워크스테이션. 영상을 올리면 **기술 검수 · 자막 생성/교정 · 금칙 검수 · 통합 검색 색인**을 병렬 처리하고, 타임라인·리스트가 연동되는 검수 워크스테이션을 제공합니다.

Claude Design 핸드오프 프로토타입(React + Babel CDN)을 **Vite + React 프로덕션 빌드**로 이식한 것입니다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ 정적 빌드
npm run preview  # 빌드 결과 미리보기
```

## 섹션 (좌측 사이드바)

| 섹션 | 내용 |
|------|------|
| 대시보드 | 처리 현황 KPI · 실시간 처리 큐 · 최근 분석 작업 테이블 |
| 업로드 | 드래그·드롭 업로드 → 4종 엔진 병렬 처리 대시보드 → 검수 리포트 |
| 아카이브 검색 | 전체 영상 크로스 검색 (키워드 + 의미), 유형·프로그램 필터 |
| 검수 리포트 | 멀티레인 타임라인 + 탭 리스트 + 인스펙터 (레이아웃 3종) |
| DB 뷰어 | jobs / block_events / captions / scene_metadata / loudness_samples 테이블 브라우저 |
| 검색 성능 평가 | Precision@5·Recall·MRR·nDCG·응답시간, PR 곡선, 카테고리별 정확도 |

## 구조

```
frontend/
  index.html          Vite 진입 (폰트 CDN: Pretendard, JetBrains Mono)
  src/
    main.jsx          마운트. data.js(window.DATA) 주입 후 React 렌더
    data.js           목업 분석 데이터 (window.DATA 전역 노출)
    styles.css        디자인 토큰 (oklch 다크 팔레트, 심각도 초록→빨강 스케일)
    app.jsx           앱 셸 — 사이드바 라우팅 + Tweaks
    nav.jsx           사이드바
    shared.jsx        공통 컴포넌트/아이콘 (Icon, Panel, Btn, SevChip …)
    home.jsx          대시보드 + 작업 테이블 + SectionHeader
    upload.jsx        업로드 화면
    dashboard.jsx     4엔진 병렬 처리 대시보드
    timeline.jsx      멀티레인 타임라인 (라우드니스/블랙/금칙/자막)
    panels.jsx        프리뷰 스테이지 · 기술 검수 · 자막 패널
    panels2.jsx       금칙 검수 · 통합 검색 패널
    inspector.jsx     선택 항목 인스펙터 + 산출물 카드
    results.jsx       검수 워크스테이션 (레이아웃 3종 조립)
    archive.jsx       아카이브 크로스 검색
    dbviewer.jsx      DB 테이블 뷰어
    evalview.jsx      검색 성능 평가
    tweaks-panel.jsx  Tweaks 패널 (디자인 도구용, 호스트 연동 시에만 표시)
```

## 데이터

`src/api.js`로 백엔드(`/api`, `/events`)에 연결됩니다. 백엔드가 켜져 있으면 모든 화면이 실제 분석 데이터로 동작하고(업로드→SSE 실시간 처리→리포트), 꺼져 있으면 `src/data.js`의 목업으로 graceful fallback 합니다. 백엔드 실행은 루트 `README.md` 참고.

## 비고

- 폰트: 본문 **Pretendard Variable**, 모노 **JetBrains Mono** (CDN 로드)
- 색상은 `oklch` + `color-mix` 사용 — 최신 브라우저 권장
- Tweaks 패널(레이아웃·강조색 조절)은 Claude Design 호스트에서만 토글되며, 기본값(워크스테이션 레이아웃 / 강조색 `#46AEE0`)이 정적으로 적용됩니다.

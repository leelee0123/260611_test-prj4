/* ============================================================
   가짜 분석 데이터 — 실제 방송 검수 결과처럼
   window.DATA 로 전역 노출
   ============================================================ */
(function () {
  const FPS = 29.97;
  const DURATION = 754.2; // 12:34.2

  // HH:MM:SS;FF (drop-frame style display)
  function tc(sec) {
    const f = Math.round((sec % 1) * FPS);
    const s = Math.floor(sec) % 60;
    const m = Math.floor(sec / 60) % 60;
    const h = Math.floor(sec / 3600);
    const p = (n) => String(n).padStart(2, "0");
    return `${p(h)}:${p(m)}:${p(s)};${p(f)}`;
  }
  function clock(sec) {
    const s = Math.floor(sec) % 60;
    const m = Math.floor(sec / 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  /* ---------------- 입력 영상 ---------------- */
  const source = {
    file: "NEWS_특보_20260611_A.mxf",
    id: "20260611_A7F3",
    container: "MXF OP1a",
    codec: "XDCAM HD422 / 50 Mbps",
    resolution: "1920×1080",
    scan: "1080i",
    fps: "29.97",
    duration: DURATION,
    durationLabel: "12:34",
    size: "4.71 GB",
    audioLayout: "8ch / 24-bit / 48kHz",
    ingest: "2026-06-11 14:22:07",
  };

  /* ---------------- 1. 기술 검수 ---------------- */
  const techQC = {
    summary: { status: "warn", pass: 5, warn: 2, fail: 1 },
    loudness: {
      targetLKFS: -24.0,        // KS X ATSC A/85 국내 -24 LKFS
      integratedLKFS: -22.6,    // 약간 큼
      truePeakDBTP: -1.2,
      lra: 7.4,
      tolerance: 2.0,
      status: "warn",
      // 시간축 라우드니스 (momentary, 약식)
      series: Array.from({ length: 120 }, (_, i) => {
        const t = (i / 120) * DURATION;
        let base = -24 + Math.sin(i / 6) * 3 + Math.sin(i / 2.3) * 1.6;
        if (i > 52 && i < 60) base += 6;       // 과대 구간
        if (i > 92 && i < 98) base += 5.2;
        if (i < 3 || i > 116) base = -58;       // 무음(블랙)
        return { t, v: Math.max(-60, base) };
      }),
    },
    audio: [
      { ch: "CH1", role: "Main L", peak: -3.1, status: "ok" },
      { ch: "CH2", role: "Main R", peak: -3.4, status: "ok" },
      { ch: "CH3", role: "MnE L", peak: -8.2, status: "ok" },
      { ch: "CH4", role: "MnE R", peak: -8.0, status: "ok" },
      { ch: "CH5", role: "내레이션", peak: -6.5, status: "ok" },
      { ch: "CH6", role: "현장음", peak: -0.4, status: "warn" }, // 클리핑 근접
      { ch: "CH7", role: "(미사용)", peak: -90, status: "mute" },
      { ch: "CH8", role: "(미사용)", peak: -90, status: "mute" },
    ],
    blacks: [
      { start: 0.0, end: 2.1, type: "프로그램 시작 블랙", status: "ok" },
      { start: 404.8, end: 406.0, type: "장면 전환 블랙", status: "warn", note: "1.2초 — 권고 0.5초 초과" },
      { start: 751.0, end: 754.2, type: "프로그램 종료 블랙", status: "ok" },
    ],
    freezes: [
      { start: 268.4, end: 270.1, type: "프리즈 의심", status: "warn", note: "1.7초 정지 프레임" },
    ],
    checks: [
      { label: "비디오 코덱 규격", value: "XDCAM HD422 50M", status: "ok" },
      { label: "해상도 / 스캔", value: "1920×1080 / 1080i", status: "ok" },
      { label: "프레임레이트", value: "29.97 fps", status: "ok" },
      { label: "통합 라우드니스", value: "-22.6 LKFS", status: "warn" },
      { label: "트루피크", value: "-1.2 dBTP", status: "ok" },
      { label: "오디오 채널 맵핑", value: "8ch (6 활성)", status: "ok" },
      { label: "CH6 현장음 레벨", value: "-0.4 dBFS", status: "warn" },
      { label: "장면전환 블랙 길이", value: "1.2s @ 06:44", status: "fail" },
    ],
  };

  /* ---------------- 2. 자막 ---------------- */
  const rawCaps = [
    [2.4, 6.1, "안녕하십니까 6월 11일 특보를 시작하겠습니다", "안녕하십니까, 6월 11일 특보를 시작하겠습니다.", true],
    [6.5, 11.2, "오늘 오전 수도권 일대에 기록적인 폭우가 쏟아졌습니다", "오늘 오전 수도권 일대에 기록적인 폭우가 쏟아졌습니다.", false],
    [12.0, 17.4, "기상청은 호우경보를 발령하고 시민들의 주의를 당부했는데요", "기상청은 호우경보를 발령하고 시민들의 주의를 당부했는데요,", false],
    [18.0, 23.6, "자세한 내용 김민수 기자가 전해드립니다", "자세한 내용, 김민수 기자가 전해 드립니다.", true],
    [24.2, 29.8, "네 제가 나와있는 이곳은 침수 피해가 가장 컸던 지역입니다", "네, 제가 나와 있는 이곳은 침수 피해가 가장 컸던 지역입니다.", true],
    [30.5, 36.0, "보시는것처럼 도로가 완전히 물에 잠겼구요", "보시는 것처럼 도로가 완전히 물에 잠겼고요,", true],
    [128.0, 133.2, "주민들은 밤사이 긴급 대피해야 했습니다", "주민들은 밤사이 긴급 대피해야 했습니다.", false],
    [201.4, 207.0, "복구 작업은 아직도 진행중인 상황입니다", "복구 작업은 아직도 진행 중인 상황입니다.", true],
    [322.5, 328.1, "씨발 이게 다 무너졌어요 라고 한 주민의 인터뷰", "○○ 이게 다 무너졌어요, 라고 한 주민의 인터뷰", true],
    [430.0, 436.4, "전문가들은 기후변화를 원인으로 지목하고 있습니다", "전문가들은 기후 변화를 원인으로 지목하고 있습니다.", true],
    [610.2, 616.0, "정부는 특별재난지역 선포를 검토하겠다고 밝혔습니다", "정부는 특별재난지역 선포를 검토하겠다고 밝혔습니다.", false],
    [705.0, 711.5, "지금까지 현장에서 전해드렸습니다", "지금까지 현장에서 전해 드렸습니다.", true],
  ];
  const captions = rawCaps.map((c, i) => ({
    idx: i + 1,
    start: c[0],
    end: c[1],
    raw: c[2],
    text: c[3],
    corrected: c[4],
    tcStart: tc(c[0]),
    tcEnd: tc(c[1]),
    conf: 0.78 + Math.random() * 0.2,
  }));
  const captionsMeta = {
    engine: "Whisper large-v3",
    corrector: "AI 교정 (맞춤법·띄어쓰기·문장부호)",
    cues: captions.length,
    corrected: captions.filter((c) => c.corrected).length,
    avgConf: 0.91,
    formats: ["SRT", "SMI"],
    duration: DURATION,
  };

  /* ---------------- 3. 금칙 검수 ---------------- */
  const block = [
    { t: 134.2, sev: 2, cat: "상표 노출", label: "음료 브랜드 로고", reason: "배경 자판기에 상표명이 약 3초간 식별 가능하게 노출됨.", action: "블러 권고", conf: 0.88 },
    { t: 228.6, sev: 4, cat: "흡연 장면", label: "인물 흡연 묘사", reason: "인터뷰 대상자가 담배를 피우는 장면이 정면으로 포착됨. 방송 심의상 모자이크 필요.", action: "모자이크 필수", conf: 0.94 },
    { t: 322.8, sev: 3, cat: "비속어", label: "음성 비속어", reason: "주민 인터뷰 중 비속어 발화. 자막 및 음성 처리 필요.", action: "비프음·자막처리", conf: 0.91 },
    { t: 430.5, sev: 5, cat: "폭력·충격", label: "붕괴 사고 현장", reason: "건물 붕괴로 인한 충격적 장면. 시청자 사전 고지 및 일부 편집 권고.", action: "사전고지·편집 검토", conf: 0.97 },
    { t: 561.0, sev: 3, cat: "선정성", label: "노출 의상", reason: "배경 인물의 과도한 노출 의상이 포착됨. 경미하나 확인 필요.", action: "검토 필요", conf: 0.72 },
    { t: 648.4, sev: 1, cat: "상표 노출", label: "차량 엠블럼", reason: "지나가는 차량의 엠블럼이 순간적으로 노출됨. 영향 미미.", action: "조치 불요", conf: 0.66 },
    { t: 690.2, sev: 2, cat: "초상권", label: "비동의 얼굴 노출", reason: "군중 속 식별 가능한 일반인 얼굴. 동의 여부 확인 필요.", action: "블러 검토", conf: 0.81 },
  ].map((b, i) => ({ ...b, id: "BLK" + String(i + 1).padStart(2, "0"), tc: tc(b.t), clock: clock(b.t) }));

  const blockMeta = {
    interval: 2,
    framesScanned: Math.round(DURATION / 2),
    flagged: block.length,
    model: "Vision 심의 v4",
    byLevel: [1, 2, 3, 4, 5].map((lv) => ({ lv, count: block.filter((b) => b.sev === lv).length })),
  };

  /* ---------------- 4. 통합 검색 인덱스 ---------------- */
  // 검색은 자막 + 금칙 + 장면 메타데이터를 합친 결과
  const sceneTags = [
    { t: 24.2, tags: ["현장 리포트", "기자", "야외", "침수 도로"], desc: "기자가 침수된 도로 앞에서 현장 리포트" },
    { t: 128.0, tags: ["주민 인터뷰", "야간", "대피"], desc: "주민 야간 대피 상황 인터뷰" },
    { t: 228.6, tags: ["인터뷰", "실내", "흡연"], desc: "실내 인터뷰 중 흡연 장면" },
    { t: 430.5, tags: ["사고 현장", "붕괴", "구조대"], desc: "건물 붕괴 현장과 구조대 활동" },
    { t: 610.2, tags: ["스튜디오", "앵커", "정부 브리핑"], desc: "스튜디오 앵커의 정부 대응 보도" },
  ].map((s) => ({ ...s, tc: tc(s.t), clock: clock(s.t) }));

  const searchMeta = {
    keywordIndex: captions.length + sceneTags.length,
    vectors: Math.round(DURATION / 2),
    archivePath: "/output/20260611_A7F3/",
  };

  /* ---------------- 산출물 ---------------- */
  const outputs = [
    { name: "20260611_A7F3.srt", type: "자막", size: "12.4 KB", kind: "srt" },
    { name: "20260611_A7F3.smi", type: "자막", size: "14.1 KB", kind: "smi" },
    { name: "scene_metadata.json", type: "장면 메타데이터", size: "88.2 KB", kind: "json" },
    { name: "block_report.pdf", type: "금칙 리포트", size: "1.2 MB", kind: "report" },
    { name: "loudness_report.json", type: "기술 검수", size: "31.0 KB", kind: "json" },
    { name: "search_archive/", type: "검색 아카이브", size: "—", kind: "archive" },
  ];

  /* ---------------- 처리 파이프라인 정의 ---------------- */
  const pipelines = [
    {
      key: "tech", name: "영상 기술 검수", mod: "--mod-tech",
      desc: "오디오·라우드니스·블랙화면",
      steps: ["스트림 디먹싱", "오디오 채널 분석", "라우드니스 측정 (LKFS)", "블랙/프리즈 프레임 스캔", "검수 리포트 생성"],
    },
    {
      key: "cap", name: "자막 생성 + 교정", mod: "--mod-cap",
      desc: "FFmpeg → Whisper → AI 교정",
      steps: ["FFmpeg 오디오 추출", "Whisper STT 디코딩", "AI 맞춤법·문장 교정", "타임코드 동기화", "SRT / SMI 출력"],
    },
    {
      key: "block", name: "금칙 검수", mod: "--mod-block",
      desc: "2초 프레임 + AI 심각도 판정",
      steps: ["2초 간격 프레임 추출", "AI 비전 분석", "심각도 Lv.1~5 판정", "카테고리 분류", "금칙 리포트 생성"],
    },
    {
      key: "search", name: "통합 검색 색인", mod: "--mod-search",
      desc: "키워드 + 의미 임베딩",
      steps: ["장면 메타데이터 수집", "텍스트 임베딩 생성", "벡터 인덱싱", "키워드 역색인", "아카이브 구성"],
    },
  ];

  /* ---------------- 다수 분석 작업 (jobs) ---------------- */
  // 가장 최근(상세 데이터 보유)이 맨 위. 나머지는 요약 + 합성 메타.
  const jobs = [
    { id: "A7F3", program: "뉴스 특보", dept: "보도국", file: "NEWS_특보_20260611_A.mxf", date: "2026-06-11 14:22", dur: 754, durLabel: "12:34", size: "4.71 GB", status: "완료", progress: 1, block: 7, maxSev: 5, cap: 12, loud: "warn", review: "검수중", detailed: true },
    { id: "E33A", program: "스포츠 하이라이트", dept: "스포츠국", file: "SPORTS_0611_live.mxf", date: "2026-06-11 13:40", dur: 1385, durLabel: "23:05", size: "8.92 GB", status: "처리중", progress: 0.62, block: 2, maxSev: 2, cap: 0, loud: "ok", review: "—" },
    { id: "F1C7", program: "아침 교양", dept: "교양제작국", file: "CULTURE_0611_am.mov", date: "2026-06-11 09:15", dur: 1997, durLabel: "33:17", size: "6.10 GB", status: "처리중", progress: 0.28, block: 0, maxSev: 0, cap: 0, loud: "—", review: "—" },
    { id: "902B", program: "다큐 인사이트", dept: "교양제작국", file: "DOCU_도시_0610.mxf", date: "2026-06-10 22:08", dur: 2872, durLabel: "47:52", size: "14.3 GB", status: "대기", progress: 0, block: 0, maxSev: 0, cap: 0, loud: "—", review: "—" },
    { id: "B219", program: "시사 매거진", dept: "보도국", file: "MAGAZINE_0610_2.mov", date: "2026-06-10 18:33", dur: 2650, durLabel: "44:10", size: "9.40 GB", status: "완료", progress: 1, block: 3, maxSev: 3, cap: 38, loud: "ok", review: "승인" },
    { id: "C84D", program: "자연 다큐", dept: "교양제작국", file: "DOCU_바다_0609.mxf", date: "2026-06-09 16:02", dur: 3108, durLabel: "51:48", size: "16.8 GB", status: "완료", progress: 1, block: 1, maxSev: 2, cap: 21, loud: "ok", review: "승인" },
    { id: "D5E1", program: "주간 예능", dept: "예능국", file: "SHOW_0608_fin.mp4", date: "2026-06-08 20:41", dur: 4102, durLabel: "1:08:22", size: "12.1 GB", status: "완료", progress: 1, block: 9, maxSev: 4, cap: 95, loud: "warn", review: "반려" },
    { id: "A0F9", program: "뉴스 데스크", dept: "보도국", file: "NEWS_데스크_0606.mxf", date: "2026-06-06 21:00", dur: 3520, durLabel: "58:40", size: "13.9 GB", status: "완료", progress: 1, block: 5, maxSev: 4, cap: 71, loud: "ok", review: "승인" },
    { id: "77C0", program: "다큐 인사이트", dept: "교양제작국", file: "DOCU_사람_0605.mxf", date: "2026-06-05 14:55", dur: 2980, durLabel: "49:40", size: "15.2 GB", status: "오류", progress: 0.45, block: 0, maxSev: 0, cap: 0, loud: "—", review: "—", error: "오디오 트랙 손상 — CH3 디코딩 실패" },
  ];

  const jobStats = {
    today: jobs.filter((j) => j.date.startsWith("2026-06-11")).length,
    processing: jobs.filter((j) => j.status === "처리중").length,
    queued: jobs.filter((j) => j.status === "대기").length,
    done: jobs.filter((j) => j.status === "완료").length,
    error: jobs.filter((j) => j.status === "오류").length,
    blockTotal: jobs.reduce((a, j) => a + j.block, 0),
    pendingReview: jobs.filter((j) => j.review === "검수중" || j.review === "반려").length,
    avgProcMin: 6.4,
    storageTB: 1.84,
    storageCapTB: 4.0,
  };

  /* ---------------- 아카이브 검색 코퍼스 (크로스 영상) ---------------- */
  const archiveCorpus = [];
  // 상세 영상의 실제 데이터
  captions.slice(0, 8).forEach((c) => archiveCorpus.push({ jobId: "A7F3", t: c.start, type: "자막", text: c.text, tags: [], sev: 0 }));
  block.forEach((b) => archiveCorpus.push({ jobId: "A7F3", t: b.t, type: "금칙", text: `${b.cat} · ${b.label}`, tags: [b.cat], sev: b.sev }));
  sceneTags.forEach((s) => archiveCorpus.push({ jobId: "A7F3", t: s.t, type: "장면", text: s.desc, tags: s.tags, sev: 0 }));
  // 다른 영상의 합성 데이터
  const synth = [
    ["B219", 412, "금칙", "정치인 인터뷰 중 상표 노출 — 의류 브랜드", ["상표 노출"], 3],
    ["B219", 880, "자막", "여야는 추경 예산안을 두고 첨예하게 대립했습니다.", [], 0],
    ["B219", 1530, "장면", "국회 본회의장 토론 현장", ["국회", "토론", "실내"], 0],
    ["C84D", 640, "장면", "심해 산호초와 어류 군집 수중 촬영", ["바다", "수중", "자연"], 0],
    ["C84D", 1820, "금칙", "다이버 산소통 제조사 로고 노출", ["상표 노출"], 2],
    ["C84D", 2410, "자막", "수온 상승으로 산호 백화 현상이 빠르게 진행되고 있습니다.", [], 0],
    ["D5E1", 305, "금칙", "출연자 비속어 발화 — 자막 미처리", ["비속어"], 3],
    ["D5E1", 1190, "금칙", "게임 중 폭력적 연출 장면", ["폭력·충격"], 4],
    ["D5E1", 2240, "금칙", "PPL 음료 상표 클로즈업", ["상표 노출"], 2],
    ["D5E1", 3360, "자막", "다음 라운드 우승자는 과연 누가 될까요?", [], 0],
    ["A0F9", 540, "금칙", "사건 사고 보도 중 충격적 사고 영상", ["폭력·충격"], 4],
    ["A0F9", 1450, "장면", "스튜디오 앵커 클로징 멘트", ["스튜디오", "앵커"], 0],
    ["A0F9", 2600, "금칙", "거리 인터뷰 일반인 비동의 얼굴 노출", ["초상권"], 2],
    ["A0F9", 3100, "자막", "정부는 추가 대책을 다음 주 발표할 예정입니다.", [], 0],
  ];
  synth.forEach((s) => archiveCorpus.push({ jobId: s[0], t: s[1], type: s[2], text: s[3], tags: s[4], sev: s[5] }));
  archiveCorpus.forEach((e, i) => {
    e.id = "AR" + String(i + 1).padStart(3, "0");
    e.tc = tc(e.t);
    e.clock = clock(e.t);
    const j = jobs.find((x) => x.id === e.jobId);
    e.file = j ? j.file : "";
    e.program = j ? j.program : "";
  });

  /* ---------------- DB 뷰어 테이블 ---------------- */
  const dbTables = [
    {
      id: "jobs", name: "jobs", desc: "분석 작업 마스터", rows: jobs.length,
      columns: ["job_id", "program", "file", "duration", "status", "block_cnt", "max_sev", "review"],
      data: jobs.map((j) => [j.id, j.program, j.file, j.durLabel, j.status, j.block, j.maxSev || "-", j.review]),
    },
    {
      id: "block_events", name: "block_events", desc: "금칙 검출 이벤트", rows: block.length + 6,
      columns: ["event_id", "job_id", "tc", "category", "severity", "confidence", "action"],
      data: [
        ...block.map((b) => [b.id, "A7F3", b.tc, b.cat, "Lv." + b.sev, (b.conf * 100).toFixed(0) + "%", b.action]),
        ["BLK08", "D5E1", tc(1190), "폭력·충격", "Lv.4", "93%", "모자이크 필수"],
        ["BLK09", "D5E1", tc(305), "비속어", "Lv.3", "89%", "비프음·자막처리"],
        ["BLK10", "A0F9", tc(540), "폭력·충격", "Lv.4", "95%", "사전고지·편집"],
        ["BLK11", "B219", tc(412), "상표 노출", "Lv.3", "84%", "블러 권고"],
        ["BLK12", "C84D", tc(1820), "상표 노출", "Lv.2", "78%", "검토 필요"],
        ["BLK13", "A0F9", tc(2600), "초상권", "Lv.2", "81%", "블러 검토"],
      ],
    },
    {
      id: "captions", name: "captions", desc: "자막 큐 (STT + 교정)", rows: captions.length,
      columns: ["cue_id", "job_id", "tc_in", "tc_out", "text", "corrected", "conf"],
      data: captions.map((c) => ["C" + String(c.idx).padStart(3, "0"), "A7F3", c.tcStart, c.tcEnd, c.text, c.corrected ? "Y" : "N", (c.conf * 100).toFixed(0) + "%"]),
    },
    {
      id: "scene_metadata", name: "scene_metadata", desc: "장면 메타데이터 (의미 색인)", rows: sceneTags.length,
      columns: ["scene_id", "job_id", "tc", "tags", "vector_dim", "desc"],
      data: sceneTags.map((s, i) => ["SC" + String(i + 1).padStart(2, "0"), "A7F3", s.tc, s.tags.join(", "), "1024", s.desc]),
    },
    {
      id: "loudness_samples", name: "loudness_samples", desc: "라우드니스 시계열 샘플", rows: 120,
      columns: ["sample_id", "job_id", "t_sec", "momentary_lkfs", "gate"],
      data: techQC.loudness.series.filter((_, i) => i % 6 === 0).map((p, i) => ["L" + String(i + 1).padStart(3, "0"), "A7F3", p.t.toFixed(1), p.v.toFixed(1), p.v < -50 ? "silent" : "active"]),
    },
  ];

  /* ---------------- 검색 시스템 성능 평가 ---------------- */
  const evalData = {
    runId: "EVAL_20260611_v4",
    dataset: "방송 아카이브 평가셋 v4 (질의 240 · 정답 1,512)",
    metrics: [
      { key: "P@5", label: "Precision@5", value: 0.91, fmt: "ratio", good: true, target: 0.85 },
      { key: "R@10", label: "Recall@10", value: 0.84, fmt: "ratio", good: true, target: 0.80 },
      { key: "MRR", label: "MRR", value: 0.88, fmt: "ratio", good: true, target: 0.82 },
      { key: "nDCG", label: "nDCG@10", value: 0.86, fmt: "ratio", good: true, target: 0.83 },
      { key: "lat50", label: "응답시간 p50", value: 42, fmt: "ms", good: true, target: 80 },
      { key: "lat95", label: "응답시간 p95", value: 118, fmt: "ms", good: true, target: 150 },
    ],
    index: { vectors: 184320, dim: 1024, sizeMB: 742, model: "ko-embed-v4", videos: jobs.filter((j) => j.status === "완료").length },
    perCategory: [
      { cat: "금칙·심의", p: 0.93, r: 0.88, n: 412 },
      { cat: "인물·인터뷰", p: 0.90, r: 0.85, n: 388 },
      { cat: "장소·현장", p: 0.89, r: 0.82, n: 356 },
      { cat: "상표·PPL", p: 0.87, r: 0.79, n: 201 },
      { cat: "자막·발화", p: 0.94, r: 0.90, n: 155 },
    ],
    benchmark: [
      { q: "위험한 사고 장면", expect: "폭력·충격", topHit: "건물 붕괴 현장", rank: 1, hit: true, lat: 38 },
      { q: "담배 피우는 장면", expect: "흡연", topHit: "실내 인터뷰 흡연", rank: 1, hit: true, lat: 41 },
      { q: "비속어가 나온 인터뷰", expect: "비속어", topHit: "주민 비속어 발화", rank: 1, hit: true, lat: 45 },
      { q: "브랜드 로고 노출", expect: "상표 노출", topHit: "자판기 음료 로고", rank: 2, hit: true, lat: 52 },
      { q: "사람 얼굴 클로즈업", expect: "초상권", topHit: "군중 일반인 얼굴", rank: 1, hit: true, lat: 39 },
      { q: "물에 잠긴 도로", expect: "침수 도로", topHit: "기자 현장 리포트", rank: 1, hit: true, lat: 36 },
      { q: "정부 발표 브리핑", expect: "정부 브리핑", topHit: "스튜디오 정부 대응", rank: 3, hit: true, lat: 61 },
      { q: "수중 촬영 자연", expect: "바다·수중", topHit: "심해 산호초 군집", rank: 1, hit: true, lat: 44 },
      { q: "노출 의상 출연자", expect: "선정성", topHit: "배경 인물 노출 의상", rank: 4, hit: false, lat: 58 },
      { q: "야간 대피 상황", expect: "대피", topHit: "주민 야간 대피", rank: 1, hit: true, lat: 40 },
    ],
    latencySeries: [44, 39, 51, 42, 38, 47, 55, 41, 36, 43, 49, 40, 38, 45, 52, 41],
    prCurve: [
      { r: 0.1, p: 0.99 }, { r: 0.2, p: 0.98 }, { r: 0.3, p: 0.97 }, { r: 0.4, p: 0.96 },
      { r: 0.5, p: 0.95 }, { r: 0.6, p: 0.93 }, { r: 0.7, p: 0.91 }, { r: 0.8, p: 0.87 },
      { r: 0.9, p: 0.79 }, { r: 1.0, p: 0.64 },
    ],
  };

  window.DATA = {
    FPS, DURATION, tc, clock,
    source, techQC, captions, captionsMeta,
    block, blockMeta, sceneTags, searchMeta,
    outputs, pipelines,
    jobs, jobStats, archiveCorpus, dbTables, evalData,
  };
})();

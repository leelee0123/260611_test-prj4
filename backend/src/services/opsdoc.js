/* ============================================================
   운영절차서 생성 — 영상별 검수 흐름·판정 기준·결과 요약 문서
   금칙 기준(rules/금칙기준.md)을 함께 첨부
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { RULES_PATH } from "../config.js";

export function writeOpsDoc(job, ctx) {
  if (!job?.out_dir) return null;
  const rules = (() => { try { return fs.readFileSync(RULES_PATH, "utf8"); } catch { return "(금칙기준.md 없음)"; } })();
  const caps = ctx?.captions || [];
  const blocks = ctx?.block?.blocks || [];
  const scenes = ctx?.scenes || [];
  const tech = ctx?.tech || {};
  const maxSev = blocks.reduce((m, b) => Math.max(m, b.severity ?? b.sev ?? 0), 0);

  const md = `# 운영 절차서 — ${job.file}

**작업 ID** ${job.job_id} · **생성** ${new Date().toLocaleString("ko-KR")}

## 1. 영상 정보

| 항목 | 값 |
|------|----|
| 파일 | ${job.file} |
| 길이 | ${job.dur_label || "—"} |
| 해상도 | ${job.resolution || "—"} |
| 코덱 | ${job.codec || "—"} |
| 용량 | ${job.size || "—"} |
| 자막 출처 | ${job.subtitle_source === "embedded" ? "내장 자막 추출" : "음성 인식(STT)"} |

## 2. 처리 파이프라인 (병렬)

1. **영상 기술 검수** — 무음/블랙/프리즈/클리핑 검출 + 라우드니스(EBU R128). 통합 ${tech?.loudness?.integratedLKFS ?? "—"} LKFS (목표 -24).
2. **자막 생성 + 교정** — ${job.subtitle_source === "embedded" ? "내장 자막" : "Whisper STT"} → AI 맞춤법·문장 교정 → SRT/SMI. 큐 ${caps.length}개.
3. **금칙 검수** — 1초 간격 프레임 + 연속 2~3장 묶음 + 구간 대사 근거 → AI 비전 심의 판정. 검출 ${blocks.length}건, 최고 Lv.${maxSev}.
4. **통합 검색 색인** — 장면 메타데이터(${scenes.length}건) + 키워드(FTS5) + 의미 임베딩.

> 한 단계 실패가 다른 병렬 단계를 중단시키지 않습니다. 프레임 처리 실패 시 해당 프레임은 정상 처리 후 계속합니다.

## 3. 검수 판정 워크플로

- 심각도 0=통과 / 1–2=주의 / 3=경고(검토 필요) / 4–5=방영 불가.
- **모호·경계 사례는 자동 통과시키지 않고 \`검토 필요\`로 분류**하여 사람이 최종 확인합니다.
- 검수자는 리포트에서 위반 프레임·타임코드·근거·권고 조치를 확인하고 승인/반려합니다.

## 4. 산출물

- \`${job.job_id}.srt\`, \`${job.job_id}.smi\` — 자막
- \`report.json\` — 프레임별 + 종합 금칙 판정
- \`violations.csv\` — 위반 목록
- 검색 아카이브: \`/output/${path.basename(job.out_dir)}/\`

## 5. 금칙 판정 기준 (현행)

> 아래 기준은 \`rules/금칙기준.md\`에서 관리되며, 파일 수정 시 다음 영상부터 즉시 반영됩니다.

${rules}
`;

  const outPath = path.join(job.out_dir, "운영절차서.md");
  fs.writeFileSync(outPath, md, "utf8");
  return outPath;
}

import React, { useEffect, useState } from "react";
import {
  AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig,
  interpolate, spring, Easing, delayRender, continueRender,
} from "remotion";
import { C, ICON } from "./theme";

export const FPS = 30;
export const DURATION = 480; // 16s

/* ───────── 폰트 로더 ───────── */
const FontLoader: React.FC = () => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    const links = [
      "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css",
      "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap",
    ];
    let pending = links.length;
    const done = () => { if (--pending <= 0) document.fonts.ready.then(() => continueRender(handle)); };
    for (const href of links) {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = href; l.onload = done; l.onerror = done;
      document.head.appendChild(l);
    }
    const t = setTimeout(() => continueRender(handle), 4000);
    return () => clearTimeout(t);
  }, [handle]);
  return null;
};

/* ───────── 헬퍼 ───────── */
const Icon: React.FC<{ d: string; size?: number; color?: string; stroke?: number; fill?: string; progress?: number }> =
  ({ d, size = 24, color = "currentColor", stroke = 1.8, fill = "none", progress = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
    strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"
    style={{ strokeDasharray: 120, strokeDashoffset: 120 * (1 - progress) }}>
    <path d={d} />
  </svg>
);

const useSpringIn = (delay: number, config = { damping: 16, mass: 0.7 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config });
};

const Reveal: React.FC<{ delay?: number; y?: number; children: React.ReactNode; style?: React.CSSProperties }> =
  ({ delay = 0, y = 18, children, style }) => {
  const s = useSpringIn(delay);
  return (
    <div style={{ opacity: s, transform: `translateY(${(1 - s) * y}px)`, ...style }}>{children}</div>
  );
};

// 씬 가장자리 페이드 (전환 부드럽게)
const Scene: React.FC<{ children: React.ReactNode; total: number }> = ({ children, total }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [0, 12, total - 12, total], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: op, justifyContent: "center", alignItems: "center" }}>{children}</AbsoluteFill>;
};

/* ───────── 배경 ───────── */
const Background: React.FC = () => {
  const f = useCurrentFrame();
  const scan = interpolate(f % 150, [0, 150], [-10, 110]);
  return (
    <AbsoluteFill style={{ background: C.bg0 }}>
      {/* 그리드 */}
      <AbsoluteFill style={{
        backgroundImage: `linear-gradient(${C.lineSoft} 1px, transparent 1px), linear-gradient(90deg, ${C.lineSoft} 1px, transparent 1px)`,
        backgroundSize: "56px 56px", opacity: 0.18,
        maskImage: "radial-gradient(ellipse 80% 70% at 50% 45%, black 30%, transparent 80%)",
      }} />
      {/* 컬러 글로우 */}
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 38%, color-mix(in oklab, ${C.accent} 16%, transparent), transparent 55%)` }} />
      {/* 스캔라인 */}
      <div style={{ position: "absolute", left: 0, right: 0, top: `${scan}%`, height: 2, background: `linear-gradient(90deg, transparent, ${C.accent}, transparent)`, opacity: 0.35 }} />
      <AbsoluteFill style={{ boxShadow: "inset 0 0 220px rgba(0,0,0,0.55)" }} />
    </AbsoluteFill>
  );
};

/* ───────── 씬 1: 브랜드 ───────── */
const BrandScene: React.FC = () => {
  const f = useCurrentFrame();
  const logo = useSpringIn(4, { damping: 12, mass: 0.8 });
  const ring = interpolate(f, [0, 60], [0, 1], { extrapolateRight: "clamp" });
  const title = "방송 영상 분석 시스템";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
      <div style={{ position: "relative", transform: `scale(${logo})` }}>
        <svg width={132} height={132} style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
          <circle cx={66} cy={66} r={60} fill="none" stroke={C.line} strokeWidth={2} />
          <circle cx={66} cy={66} r={60} fill="none" stroke={C.accent} strokeWidth={3} strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 60} strokeDashoffset={2 * Math.PI * 60 * (1 - ring)} />
        </svg>
        <div style={{ width: 132, height: 132, display: "grid", placeItems: "center" }}>
          <div style={{ width: 78, height: 78, borderRadius: 20, background: C.accent, display: "grid", placeItems: "center", color: C.inkOnAccent, boxShadow: `0 12px 40px color-mix(in oklab, ${C.accent} 40%, transparent)` }}>
            <Icon d={ICON.film} size={42} color={C.inkOnAccent} stroke={1.9} progress={Math.min(1, logo * 1.4)} />
          </div>
        </div>
      </div>

      <div style={{ overflow: "hidden", display: "flex", gap: 2 }}>
        {title.split("").map((ch, i) => {
          const s = spring({ frame: f - 26 - i * 2.2, fps: FPS, config: { damping: 18 } });
          return (
            <span key={i} style={{
              fontFamily: C.fontUI, fontSize: 62, fontWeight: 800, letterSpacing: "-0.02em",
              color: C.tx0, opacity: s, transform: `translateY(${(1 - s) * 26}px)`,
              whiteSpace: "pre",
            }}>{ch === " " ? " " : ch}</span>
          );
        })}
      </div>

      <Reveal delay={60} y={12}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontFamily: C.fontMono, fontSize: 18, color: C.tx2, letterSpacing: "0.18em" }}>
          <span style={{ width: 28, height: 1, background: C.line }} />
          BROADCAST&nbsp;VIDEO&nbsp;ANALYSIS
          <span style={{ width: 28, height: 1, background: C.line }} />
        </div>
      </Reveal>
    </div>
  );
};

/* ───────── 씬 2: 4 엔진 ───────── */
const ENGINES = [
  { icon: ICON.wave, title: "기술 검수", desc: "라우드니스 · 블랙 · 무음", color: C.modTech },
  { icon: ICON.caption, title: "자막 생성·교정", desc: "STT → AI 교정 → SRT", color: C.modCap },
  { icon: ICON.shield, title: "금칙 검수", desc: "AI 심의 Lv.1~5 판정", color: C.modBlock },
  { icon: ICON.search, title: "통합 검색", desc: "키워드 + 의미 임베딩", color: C.modSearch },
];

const EngineCard: React.FC<{ e: typeof ENGINES[0]; index: number }> = ({ e, index }) => {
  const f = useCurrentFrame();
  const delay = 24 + index * 9;
  const s = spring({ frame: f - delay, fps: FPS, config: { damping: 15, mass: 0.7 } });
  const prog = interpolate(f, [delay + 14, delay + 60], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const iconDraw = interpolate(f, [delay, delay + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{
      width: 252, background: C.bg1, border: `1px solid ${C.lineSoft}`, borderRadius: 18, padding: "22px 20px",
      opacity: s, transform: `translateY(${(1 - s) * 40}px) scale(${0.92 + s * 0.08})`,
      boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${e.color} 14%, transparent), 0 16px 40px rgba(0,0,0,0.35)`,
      display: "flex", flexDirection: "column", gap: 14,
    }}>
      <div style={{ width: 52, height: 52, borderRadius: 14, display: "grid", placeItems: "center", background: `color-mix(in oklab, ${e.color} 18%, ${C.bg2})`, color: e.color }}>
        <Icon d={e.icon} size={28} color={e.color} progress={iconDraw} />
      </div>
      <div>
        <div style={{ fontFamily: C.fontUI, fontSize: 22, fontWeight: 750, color: C.tx0, letterSpacing: "-0.01em" }}>{e.title}</div>
        <div style={{ fontFamily: C.fontUI, fontSize: 14, color: C.tx3, marginTop: 4 }}>{e.desc}</div>
      </div>
      <div style={{ height: 5, borderRadius: 5, background: C.bgInset, overflow: "hidden", marginTop: 2 }}>
        <div style={{ height: "100%", width: `${prog * 100}%`, background: prog >= 1 ? C.ok : e.color, borderRadius: 5 }} />
      </div>
    </div>
  );
};

const EnginesScene: React.FC = () => {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 40 }}>
      <Reveal y={14}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: C.fontUI, fontSize: 40, fontWeight: 800, color: C.tx0, letterSpacing: "-0.02em" }}>
            올리면, <span style={{ color: C.accent }}>4가지를 동시에</span> 분석합니다
          </div>
          <div style={{ fontFamily: C.fontMono, fontSize: 15, color: C.tx2, marginTop: 8, letterSpacing: "0.05em" }}>한 번의 업로드 · 4종 엔진 병렬 처리</div>
        </div>
      </Reveal>
      <div style={{ display: "flex", gap: 20 }}>
        {ENGINES.map((e, i) => <EngineCard key={e.title} e={e} index={i} />)}
      </div>
    </div>
  );
};

/* ───────── 씬 3: 핵심 기능 ───────── */
const SeverityBar: React.FC = () => {
  const f = useCurrentFrame();
  const grow = interpolate(f, [10, 44], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const mark = interpolate(f, [44, 95], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ width: 520 }}>
      <div style={{ height: 22, borderRadius: 11, overflow: "hidden", background: C.bgInset, position: "relative", width: `${grow * 100}%`, minWidth: 22 }}>
        <div style={{ position: "absolute", inset: 0, width: 520, background: `linear-gradient(90deg, ${C.sev[0]}, ${C.sev[1]}, ${C.sev[2]}, ${C.sev[3]}, ${C.sev[4]})` }} />
      </div>
      <div style={{ position: "relative", height: 0 }}>
        <div style={{ position: "absolute", left: `${mark * 100}%`, top: -30, transform: "translateX(-50%)", width: 3, height: 30, background: C.tx0, opacity: grow }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, fontFamily: C.fontMono, fontSize: 14, color: C.tx3 }}>
        <span>Lv.1 통과</span><span style={{ color: C.sev[4] }}>Lv.5 방영 불가</span>
      </div>
    </div>
  );
};

const SearchPill: React.FC = () => {
  const f = useCurrentFrame();
  const q = "위험한 사고 장면";
  const n = Math.floor(interpolate(f, [12, 60], [0, q.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const showRes = f > 64;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 20px", width: 460, background: C.bg1, border: `1px solid ${C.line}`, borderRadius: 14 }}>
        <Icon d={ICON.search} size={20} color={C.modSearch} />
        <span style={{ fontFamily: C.fontUI, fontSize: 20, color: C.tx0 }}>{q.slice(0, n)}</span>
        {!showRes && <span style={{ width: 2, height: 22, background: C.modSearch, opacity: (f % 16) < 8 ? 1 : 0 }} />}
      </div>
      <div style={{ opacity: showRes ? interpolate(f, [64, 76], [0, 1], { extrapolateRight: "clamp" }) : 0, fontFamily: C.fontMono, fontSize: 14, color: C.tx2 }}>
        ≈ 의미 매칭 <span style={{ color: C.modSearch, fontWeight: 700 }}>12건</span> · 붕괴 · 흡연 · 폭력 장면 자동 검색
      </div>
    </div>
  );
};

const FeaturesScene: React.FC = () => {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 46, width: 1000 }}>
      <Reveal y={12}>
        <div style={{ fontFamily: C.fontUI, fontSize: 34, fontWeight: 800, color: C.tx0, letterSpacing: "-0.02em", textAlign: "center" }}>
          심각도는 <span style={{ color: C.sev[2] }}>초록</span>→<span style={{ color: C.sev[4] }}>빨강</span>, 검색은 <span style={{ color: C.modSearch }}>의미</span>까지
        </div>
      </Reveal>
      <Sequence from={8} layout="none"><SeverityBar /></Sequence>
      <Sequence from={40} layout="none"><SearchPill /></Sequence>
    </div>
  );
};

/* ───────── 씬 4: 클로징 ───────── */
const ClosingScene: React.FC = () => {
  const f = useCurrentFrame();
  const dots = [C.modTech, C.modCap, C.modBlock, C.modSearch];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
      <div style={{ display: "flex", gap: 14 }}>
        {dots.map((c, i) => {
          const s = spring({ frame: f - 6 - i * 5, fps: FPS, config: { damping: 11 } });
          return <div key={i} style={{ width: 16, height: 16, borderRadius: 5, background: c, transform: `scale(${s})`, boxShadow: `0 0 18px ${c}` }} />;
        })}
      </div>
      <Reveal delay={20} y={20}>
        <div style={{ textAlign: "center", fontFamily: C.fontUI, fontWeight: 800, color: C.tx0, fontSize: 46, lineHeight: 1.25, letterSpacing: "-0.02em" }}>
          업로드 한 번으로,<br /><span style={{ color: C.accent }}>검수 아카이브</span>가 완성됩니다
        </div>
      </Reveal>
      <Reveal delay={42} y={10}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 18px", border: `1px solid ${C.line}`, borderRadius: 999, background: C.bg1 }}>
          <div style={{ width: 26, height: 26, borderRadius: 7, background: C.accent, display: "grid", placeItems: "center", color: C.inkOnAccent }}>
            <Icon d={ICON.film} size={16} color={C.inkOnAccent} />
          </div>
          <span style={{ fontFamily: C.fontUI, fontSize: 18, fontWeight: 700, color: C.tx0 }}>방송 영상 분석 시스템</span>
          <span style={{ fontFamily: C.fontMono, fontSize: 13, color: C.tx3 }}>v4</span>
        </div>
      </Reveal>
    </div>
  );
};

/* ───────── 합성 ───────── */
export const Intro: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: C.bg0 }}>
      <FontLoader />
      <Background />
      <Sequence from={0} durationInFrames={120}><Scene total={120}><BrandScene /></Scene></Sequence>
      <Sequence from={112} durationInFrames={176}><Scene total={176}><EnginesScene /></Scene></Sequence>
      <Sequence from={284} durationInFrames={120}><Scene total={120}><FeaturesScene /></Scene></Sequence>
      <Sequence from={400} durationInFrames={80}><Scene total={80}><ClosingScene /></Scene></Sequence>
    </AbsoluteFill>
  );
};

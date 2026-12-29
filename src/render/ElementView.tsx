import { memo, useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import type { El, Theme } from "../model/types";
import { color, font } from "../model/theme";
import { fillText, read, type LiveData } from "../live/data";
import { assetUrl } from "../state/assets";
import { applyFrame } from "../engine/animate";
import type { Clock } from "../engine/clock";

export type NodeMap = Map<string, { node: HTMLDivElement; el: El }>;
interface Props { el: El; theme: Theme; data: LiveData; clock: Clock; nodes: NodeMap; assetsV: number }

const MASKS: Record<string, CSSProperties> = {
  circle: { clipPath: "ellipse(50% 50% at 50% 50%)" },
  hexagon: { clipPath: "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)" },
  diamond: { clipPath: "polygon(50% 0,100% 50%,50% 100%,0 50%)" },
  slant: { clipPath: "polygon(14% 0,100% 0,86% 100%,0 100%)" },
  arch: { borderRadius: "50% 50% 0 0 / 40% 40% 0 0", overflow: "hidden" },
  fadeBottom: { maskImage: "linear-gradient(#000 55%, transparent)", WebkitMaskImage: "linear-gradient(#000 55%, transparent)" },
};

export function polygonPoints(e: El) {
  if (e.type === "path") return e.points ?? "0,0 100,0 100,100";
  const n = Math.max(3, e.sides ?? 5);
  const total = e.type === "star" ? n * 2 : n;
  return Array.from({ length: total }, (_, i) => {
    const r = e.type === "star" && i % 2 ? 21 : 50;
    const a = (i / total) * Math.PI * 2 - Math.PI / 2;
    return `${(50 + Math.cos(a) * r).toFixed(2)},${(50 + Math.sin(a) * r).toFixed(2)}`;
  }).join(" ");
}

const rnd = (i: number, s: number) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

/** Particules déterministes : la timeline peut se positionner à tout instant. */
function Particles({ el, theme }: { el: El; theme: Theme }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current!;
    const host = cv.closest("[data-id]") as HTMLElement & { __draw?: (t: number) => void };
    const ctx = cv.getContext("2d")!;
    const k = 0.5; // demi-résolution : bien plus léger sur mobile
    cv.width = Math.max(1, el.w * k);
    cv.height = Math.max(1, el.h * k);
    const lowEnd = (navigator.hardwareConcurrency || 4) <= 4;
    const n = Math.min(250, Math.round((el.count ?? 60) * (lowEnd ? 0.6 : 1)));
    host.__draw = (t) => {
      const W = cv.width, H = cv.height;
      ctx.clearRect(0, 0, W, H);
      const main = host.style.getPropertyValue("--c") || color(el.fill, theme);
      const palette = [main, color("$primary", theme), color("$secondary", theme)];
      const sp = el.speed ?? 1, size = (el.size ?? 5) * k;
      for (let i = 0; i < n; i++) {
        const r1 = rnd(i, 1), r2 = rnd(i, 2), r3 = rnd(i, 3);
        ctx.fillStyle = el.particle === "confetti" ? palette[i % 3] : main;
        ctx.globalAlpha = 0.35 + r3 * 0.65;
        const v = (0.3 + r3) * sp * t;
        if (el.particle === "confetti") {
          const x = r1 * W + Math.sin(t * 2 + i) * 20, y = ((r2 + v * 0.16) % 1) * (H + 20) - 10;
          ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 * (r1 - 0.5) + i);
          ctx.fillRect(-size / 2, -size / 4, size, (size / 2) * (0.4 + Math.abs(Math.sin(t * 4 + i))));
          ctx.restore();
        } else if (el.particle === "streaks") {
          const x = ((r1 + v * 0.3) % 1) * (W + 200) - 100;
          ctx.fillRect(x, r2 * H, size * 14 * (0.4 + r3), Math.max(1, size * 0.3));
        } else {
          const up = el.particle === "sparks" ? 0.18 : 0.03;
          const y = (1 - ((r2 + v * up) % 1)) * H;
          const x = r1 * W + Math.sin(t * sp + i) * (el.particle === "sparks" ? 8 : 26);
          ctx.beginPath(); ctx.arc(x, y, size * (0.3 + r3 * 0.7), 0, 6.3); ctx.fill();
        }
      }
    };
    return () => { delete host.__draw; };
  }, [el, theme]);
  return <canvas ref={ref} className="h-full w-full" />;
}

function Waves({ el }: { el: El }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current!;
    const host = box.closest("[data-id]") as HTMLElement & { __draw?: (t: number) => void };
    host.__draw = (t) => {
      [...box.children].forEach((c, i) => {
        const p = (t * 0.25 * (el.speed ?? 1) + i / box.children.length) % 1;
        const s = (c as HTMLElement).style;
        s.transform = `scale(${0.15 + p * 0.85})`;
        s.opacity = String(1 - p);
      });
    };
    return () => { delete host.__draw; };
  }, [el]);
  return (
    <div ref={ref} className="relative h-full w-full">
      {Array.from({ length: Math.min(8, el.count ?? 4) }, (_, i) => (
        <div key={i} className="absolute inset-0 rounded-full" style={{ border: `${el.thickness ?? 3}px solid var(--c)` }} />
      ))}
    </div>
  );
}

function Sweep({ el }: { el: El }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const beam = ref.current!;
    const host = beam.closest("[data-id]") as HTMLElement & { __draw?: (t: number) => void };
    host.__draw = (t) => { beam.style.transform = `translateX(${(((t * 0.3 * (el.speed ?? 1)) % 1) * 2 - 1) * 100}%)`; };
    return () => { delete host.__draw; };
  }, [el]);
  return (
    <div className="h-full w-full overflow-hidden">
      <div ref={ref} className="h-full w-full" style={{ background: "linear-gradient(105deg, transparent 35%, var(--c) 50%, transparent 65%)" }} />
    </div>
  );
}

function TextContent({ el, theme, data }: { el: El; theme: Theme; data: LiveData }) {
  const ref = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const base = fillText(el.text ?? "", data);
  const value = el.varName ? (data.vars?.[el.varName] ?? el.varValue ?? base) : base;
  const size = el.fontSize ?? 60;
  const fit = () => {
    const d = ref.current;
    if (!d) return;
    d.style.fontSize = size + "px";
    const inner = d.firstElementChild as HTMLElement;
    const slot = ghost.current?.offsetWidth ? ghost.current : null;
    if ((!el.fit && !slot) || !inner.offsetWidth || !d.clientWidth) return;
    // zone variable : la place disponible est celle du texte d'origine
    const W = slot ? Math.min(slot.offsetWidth, d.clientWidth) : d.clientWidth;
    const H = slot ? Math.min(slot.offsetHeight, d.clientHeight) : d.clientHeight;
    let fs = size;
    for (let i = 0; i < 4; i++) {
      const next = Math.min(size, fs * Math.min(W / inner.offsetWidth, H / inner.offsetHeight));
      if (Math.abs(next - fs) < 0.1) break;
      d.style.fontSize = (fs = next) + "px";
    }
  };
  useLayoutEffect(fit);
  // recalcul lorsque les polices web sont prêtes
  useEffect(() => { document.fonts.ready.then(fit); }, [el, value]);
  const typed = el.clips.some((c) => c.type === "typewriter");
  const multi = value.includes("\n");
  return (
    <div ref={ref} style={{
      position: "relative", width: "100%", height: "100%", display: "flex", alignItems: "center",
      justifyContent: el.align === "left" ? "flex-start" : el.align === "right" ? "flex-end" : "center",
      fontFamily: font(el.font, theme), fontWeight: el.fontWeight, letterSpacing: el.letterSpacing, lineHeight: el.lineHeight,
      textAlign: el.align, textTransform: el.uppercase ? "uppercase" : undefined, color: "var(--c)",
      WebkitTextStroke: el.textStroke ? `${el.textStroke}px ${color(el.stroke, theme)}` : undefined, paintOrder: "stroke fill",
    }}>
      <span style={{ whiteSpace: el.varName || (el.fit && !multi) ? "pre" : "pre-wrap", flexShrink: el.varName || el.fit ? 0 : 1 }}>
        {typed ? Array.from(value).map((c, i) => <span data-ch key={i}>{c}</span>) : value}
      </span>
      {el.varName && <span ref={ghost} aria-hidden style={{ position: "absolute", left: 0, top: 0, visibility: "hidden", whiteSpace: "pre" }}>{base}</span>}
    </div>
  );
}

function Portrait({ el, theme, data }: { el: El; theme: Theme; data: LiveData }) {
  const bound = el.src?.startsWith("{{");
  const url = bound ? assetUrl(fillText(el.src!, data)) : assetUrl(el.src);
  const who = bound ? String(read(data, el.src!.slice(2, -2).replace(".portrait", ".name")) ?? "") : "";
  if (url)
    return <img src={url} alt="" draggable={false} decoding="async" className="h-full w-full" style={{ objectFit: el.objectFit, objectPosition: `50% ${el.focusY ?? 50}%` }} />;
  const initials = who.split(/\s+/).map((s) => s[0]).join("").slice(0, 3).toUpperCase();
  return (
    <div className="flex h-full w-full flex-col items-center justify-end overflow-hidden" style={{ background: "linear-gradient(160deg, var(--c), #000a)" }}>
      <svg viewBox="0 0 100 110" className="h-4/5 w-4/5" preserveAspectRatio="xMidYMax meet">
        <circle cx="50" cy="42" r="22" fill={color("$muted", theme)} opacity=".35" />
        <path d="M8 110c0-30 18-44 42-44s42 14 42 44z" fill={color("$muted", theme)} opacity=".35" />
        <text x="50" y="50" textAnchor="middle" fontSize="20" fill={color("$text", theme)} fontFamily={theme.fontDisplay}>{initials || "?"}</text>
      </svg>
    </div>
  );
}

function Video({ el, src, clock }: { el: El; src?: string; clock: Clock }) {
  const ref = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    const v = ref.current!;
    const host = v.closest("[data-id]") as HTMLElement & { __draw?: (t: number) => void };
    const draw = (t: number) => {
      const at = v.duration ? Math.max(0, t - el.start) % v.duration : 0;
      if (Math.abs(v.currentTime - at) > (clock.playing ? 0.3 : 0.04)) v.currentTime = at;
      if (clock.playing) v.play().catch(() => {}); else v.pause();
    };
    host.__draw = draw;
    v.onloadedmetadata = () => draw(clock.time);
    return () => { delete host.__draw; };
  }, [el, src, clock]);
  return <video ref={ref} src={src} muted playsInline preload="auto" className="h-full w-full" style={{ objectFit: el.objectFit, objectPosition: `50% ${el.focusY ?? 50}%`, borderRadius: el.radius }} />;
}

const media = (el: El, data: LiveData) => (el.varName ? data.vars?.[el.varName] || el.varValue || el.src : el.src);

function percent(el: El, data: LiveData, fallback: number) {
  const own = el.varName ? data.vars?.[el.varName] ?? el.varValue : undefined;
  const raw = own ?? (el.bind ? read(data, el.bind) : fallback);
  return Math.max(0, Math.min(100, parseFloat(String(raw)) || 0));
}

function Content({ el, theme, data, clock }: { el: El; theme: Theme; data: LiveData; clock: Clock }) {
  const stroke = color(el.stroke, theme);
  const bg = el.fill2 ? `linear-gradient(${el.gradientAngle}deg, var(--c), ${color(el.fill2, theme)})` : "var(--c)";
  const boxed: CSSProperties = {
    width: "100%", height: "100%", background: bg, borderRadius: el.radius,
    border: el.strokeWidth ? `${el.strokeWidth}px solid ${stroke}` : undefined,
  };
  const listFont = { fontFamily: font(el.font, theme), fontSize: el.fontSize, color: color("$text", theme) };
  switch (el.type) {
    case "rect": case "line": return <div style={boxed} />;
    case "ellipse": return <div style={{ ...boxed, borderRadius: "50%" }} />;
    case "polygon": case "star": case "path": {
      const gid = "g" + el.id;
      return (
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">
          {el.fill2 && (
            <linearGradient id={gid} gradientTransform={`rotate(${el.gradientAngle - 90} .5 .5)`}>
              <stop offset="0" style={{ stopColor: "var(--c)" }} /><stop offset="1" stopColor={color(el.fill2, theme)} />
            </linearGradient>
          )}
          <polygon points={polygonPoints(el)} style={{ fill: el.fill2 ? `url(#${gid})` : "var(--c)" }} stroke={stroke} strokeWidth={el.strokeWidth} strokeLinejoin={el.radius ? "round" : "miter"} vectorEffect="non-scaling-stroke" />
        </svg>
      );
    }
    case "ring": {
      const pct = percent(el, data, 100);
      const t = el.thickness ?? 18, r = Math.max(1, Math.min(el.w, el.h) / 2 - t / 2);
      return (
        <svg width="100%" height="100%" viewBox={`0 0 ${el.w} ${el.h}`} overflow="visible">
          {el.bind && <circle cx={el.w / 2} cy={el.h / 2} r={r} fill="none" stroke={color("$surface", theme)} strokeWidth={t} />}
          <circle cx={el.w / 2} cy={el.h / 2} r={r} fill="none" style={{ stroke: "var(--c)", transition: "stroke-dasharray .5s" }} strokeWidth={t} pathLength={100} strokeDasharray={`${pct} 100`} transform={`rotate(-90 ${el.w / 2} ${el.h / 2})`} />
        </svg>
      );
    }
    case "bar": {
      const pct = percent(el, data, 60);
      return (
        <div style={{ ...boxed, background: color(el.fill2 ?? "$surface", theme), overflow: "hidden" }}>
          <div style={{ width: "100%", height: "100%", background: "var(--c)", transformOrigin: "left", transform: `scaleX(${pct / 100})`, transition: "transform .5s" }} />
        </div>
      );
    }
    case "chart": {
      const rows = data.top5;
      const max = Math.max(1, ...rows.map((r) => r.score));
      return (
        <div className="flex h-full w-full items-end gap-4" style={listFont}>
          {rows.map((r, i) => (
            <div key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center" style={{ fontSize: 24 }}>
              <span>{r.score}</span>
              <div style={{ height: `${(r.score / max) * 80}%`, background: bg, borderRadius: "8px 8px 0 0" }} />
              <span className="truncate">{r.name}</span>
            </div>
          ))}
        </div>
      );
    }
    case "text": return <TextContent el={el} theme={theme} data={data} />;
    case "image": return (
      <div className="h-full w-full overflow-hidden" style={{ borderRadius: el.radius, border: el.strokeWidth ? `${el.strokeWidth}px solid ${stroke}` : undefined }}>
        <Portrait el={{ ...el, src: media(el, data) }} theme={theme} data={data} />
      </div>
    );
    case "video": return <Video el={el} src={assetUrl(media(el, data))} clock={clock} />;
    case "particles": return <Particles el={el} theme={theme} />;
    case "waves": return <Waves el={el} />;
    case "sweep": return <Sweep el={el} />;
    case "list": {
      const all = el.bind === "top5" ? data.top5 : data.ranking;
      const n = el.rows ?? 5;
      return (
        <div className="flex h-full w-full flex-col gap-2" style={listFont}>
          {Array.from({ length: n }, (_, i) => (
            <div key={i} className="flex min-h-0 flex-1 items-center gap-6 px-8" style={{ background: "var(--c)", borderRadius: el.radius, borderLeft: `10px solid ${color(i === 0 ? "$accent" : "$muted", theme)}` }}>
              <b style={{ width: "1.6em", fontFamily: font("$display", theme), color: color(i < 3 ? "$primary" : "$muted", theme) }}>{i + 1}</b>
              <span className="min-w-0 flex-1 truncate uppercase">{all[i]?.name ?? "—"}</span>
              <span style={{ fontFamily: font("$display", theme) }}>{all[i]?.score ?? ""}</span>
            </div>
          ))}
        </div>
      );
    }
    case "chat": return (
      <div className="flex h-full w-full flex-col justify-end gap-2 overflow-hidden p-5" style={{ ...listFont, background: "color-mix(in srgb, var(--c) 82%, transparent)", borderRadius: el.radius, border: `2px solid ${color("$muted", theme)}33` }}>
        {data.chat.slice(-(el.rows ?? 6)).map((m, i) => (
          <div key={i} className="leading-tight break-words"><b style={{ color: color(i % 2 ? "$primary" : "$secondary", theme) }}>{m.user}</b> {m.text}</div>
        ))}
        {!data.chat.length && <div style={{ color: color("$muted", theme) }}>Chat en attente…</div>}
      </div>
    );
    case "timer": {
      const s = Math.max(0, Math.ceil(data.timer));
      return <div className="flex h-full w-full items-center justify-center tabular-nums" style={{ ...listFont, color: "var(--c)" }}>{String(Math.floor(s / 60)).padStart(2, "0")}:{String(s % 60).padStart(2, "0")}</div>;
    }
    case "notification": return data.notification ? (
      <div className="flex h-full w-full items-center justify-center px-6 text-center" style={{ ...boxed, ...listFont, color: color("$bg", theme) }}>{data.notification}</div>
    ) : null;
  }
}

const DYNAMIC = new Set(["list", "chat", "timer", "notification", "chart", "bar", "ring"]);
export const isDynamic = (e: El) => DYNAMIC.has(e.type) || !!e.varName || !!e.text?.includes("{{") || !!e.src?.startsWith("{{");

export const ElementView = memo(function ElementView({ el, theme, data, clock, nodes }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    nodes.set(el.id, { node, el });
    applyFrame(node, el, clock.time, clock.design, theme);
    return () => { nodes.delete(el.id); };
  });
  const halo = el.halo > 0 && (
    <div style={{ position: "absolute", inset: -el.halo, background: "radial-gradient(closest-side, var(--c), transparent)", opacity: 0.55, pointerEvents: "none" }} />
  );
  return (
    <div ref={ref} data-id={el.id} style={{ position: "absolute", left: 0, top: 0, width: el.w, height: el.h, pointerEvents: el.locked ? "none" : "auto", mixBlendMode: el.blend, contain: "layout style" }}>
      {halo}
      <div style={{ width: "100%", height: "100%", position: "relative", ...MASKS[el.mask] }}>
        <Content el={el} theme={theme} data={data} clock={clock} />
      </div>
    </div>
  );
}, (a, b) => a.el === b.el && a.theme === b.theme && a.clock === b.clock && a.assetsV === b.assetsV && (a.data === b.data || !isDynamic(a.el)));

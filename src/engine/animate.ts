import type { AnimProp, Bezier, Clip, Ease, El, Keyframe, Theme } from "../model/types";
import { color } from "../model/theme";

function cubic(b: Bezier, x: number) {
  const [x1, y1, x2, y2] = b;
  const f = (a: number, c: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * c + t ** 3;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 18; i++) {
    t = (lo + hi) / 2;
    if (f(x1, x2, t) < x) lo = t; else hi = t;
  }
  return f(y1, y2, t);
}

export function ease(kind: Ease, p: number, bezier: Bezier = [0.25, 0.1, 0.25, 1]): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  switch (kind) {
    case "easeIn": return p * p * p;
    case "easeOut": return 1 - (1 - p) ** 3;
    case "easeInOut": return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
    case "bounce": {
      const n = 7.5625, d = 2.75;
      if (p < 1 / d) return n * p * p;
      if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
      if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
      return n * (p -= 2.625 / d) * p + 0.984375;
    }
    case "elastic": return 2 ** (-10 * p) * Math.sin((p * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
    case "custom": return cubic(bezier, p);
    default: return p;
  }
}

const lerpColor = (a: string, b: string, k: number) => {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  if (a[0] !== "#" || b[0] !== "#" || a.length < 7 || b.length < 7) return k < 1 ? a : b;
  const x = p(a), y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`;
};

function sample(keys: Keyframe[], t: number, theme: Theme): number | string {
  const val = (v: number | string) => (typeof v === "string" ? color(v, theme) : v);
  if (t <= keys[0].t) return val(keys[0].v);
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i], a = keys[i - 1];
    if (t < b.t) {
      const k = ease(b.ease, (t - a.t) / (b.t - a.t), b.bezier);
      const va = val(a.v), vb = val(b.v);
      return typeof va === "number" && typeof vb === "number" ? va + (vb - va) * k : lerpColor(String(va), String(vb), k);
    }
  }
  return val(keys[keys.length - 1].v);
}

export interface Frame {
  x: number; y: number; w: number; h: number; rotation: number; scale: number; opacity: number;
  color: string; blur: number; glow: number; visible: boolean;
  brightness: number; skew: number; reveal: number; revealDir: Clip["dir"]; chars: number; scrollX: number;
}

/** design = composition « au repos » : clips et fenêtres d'affichage ignorés. */
export function evaluate(e: El, t: number, design: boolean, theme: Theme): Frame {
  const k = (p: AnimProp, base: number) => (e.tracks[p]?.length ? (sample(e.tracks[p]!, t, theme) as number) : base);
  const f: Frame = {
    x: k("x", e.x), y: k("y", e.y), w: k("w", e.w), h: k("h", e.h), rotation: k("rotation", e.rotation),
    scale: k("scale", 1), opacity: k("opacity", e.opacity), blur: k("blur", e.blur), glow: k("glow", e.glow),
    color: e.tracks.color?.length ? (sample(e.tracks.color, t, theme) as string) : color(e.fill, theme),
    visible: k("visible", 1) >= 0.5, brightness: 1, skew: 0, reveal: 1, revealDir: "left", chars: 1, scrollX: 0,
  };
  if (design) return f;
  if (t < e.start || (e.end != null && t > e.end)) f.visible = false;
  for (const c of e.clips) applyClip(f, c, t);
  return f;
}

function applyClip(f: Frame, c: Clip, t: number) {
  let raw = (t - c.start) / Math.max(0.01, c.duration);
  const oscillates = c.type === "pulse" || c.type === "shake" || c.type === "glitch" || c.type === "flash";
  if (c.loop && raw > 0) raw %= 1;
  if (oscillates && (raw <= 0 || raw >= 1)) return;
  const p = ease(c.ease, raw, c.bezier);
  const a = c.amount;
  const off = (d: number) => {
    if (c.dir === "left") f.x -= d; else if (c.dir === "right") f.x += d; else if (c.dir === "up") f.y -= d; else f.y += d;
  };
  const dist = (c.dir === "left" || c.dir === "right" ? 700 : 450) * a;
  const fade = (v: number) => (f.opacity *= Math.max(0, Math.min(1, v)));
  switch (c.type) {
    case "appear": if (raw < 0) f.visible = false; break;
    case "fadeIn": fade(p); break;
    case "fadeOut": fade(1 - p); break;
    case "slideIn": off(dist * (1 - p)); fade(raw * 3); break;
    case "slideOut": off(dist * p); fade((1 - raw) * 3); break;
    case "zoomIn": f.scale *= Math.max(0, 1 + (p - 1) * Math.min(1, a)) + (a > 1 ? (1 - p) * (a - 1) : 0); fade(raw * 3); break;
    case "zoomOut": f.scale *= Math.max(0, 1 - p * a); fade(1 - p); break;
    case "spin": f.rotation += 360 * a * (p - 1); fade(raw * 4); break;
    case "bounce": if (raw < 0) f.opacity = 0; else f.y -= 300 * a * (1 - ease("bounce", raw)); break;
    case "shake": f.x += Math.sin(raw * Math.PI * 12) * 24 * a * (c.loop ? 1 : 1 - raw); break;
    case "pulse": f.scale *= 1 + Math.sin(raw * Math.PI) * 0.12 * a; break;
    case "typewriter": f.chars = Math.max(0, Math.min(1, p)); break;
    case "scroll": if (raw >= 0) f.scrollX = (c.dir === "right" ? -1 : 1) * (1 - 2 * p) * 1920 * a; break;
    case "reveal": f.reveal = Math.max(0, Math.min(1, p)); f.revealDir = c.dir; break;
    case "flash": f.brightness += Math.sin(raw * Math.PI) * 2.5 * a; break;
    case "glitch": {
      const s = Math.sin(raw * 97) * Math.sin(raw * 41);
      f.skew = s * 18 * a; f.x += s * 30 * a;
      break;
    }
  }
}

/** Écrit l'état calculé directement dans le DOM (aucun rendu React pendant la lecture). */
export function applyFrame(node: HTMLElement, e: El, t: number, design: boolean, theme: Theme) {
  const f = evaluate(e, t, design, theme);
  const s = node.style;
  if (e.hidden || !f.visible) { s.display = "none"; return; }
  s.display = "";
  s.width = f.w + "px";
  s.height = f.h + "px";
  s.transform = `translate3d(${f.x + f.scrollX}px,${f.y}px,0) rotate(${f.rotation}deg) skewX(${f.skew}deg) scale(${f.scale})`;
  s.opacity = String(f.opacity);
  s.setProperty("--c", f.color);
  const filters: string[] = [];
  if (f.blur > 0.1) filters.push(`blur(${f.blur}px)`);
  const br = e.brightness * f.brightness;
  if (br !== 1) filters.push(`brightness(${br})`);
  if (e.contrast !== 1) filters.push(`contrast(${e.contrast})`);
  if (e.saturate !== 1) filters.push(`saturate(${e.saturate})`);
  if (e.grayscale) filters.push(`grayscale(${e.grayscale})`);
  if (e.shadow) filters.push(`drop-shadow(0 ${e.shadow / 2}px ${e.shadow}px rgba(0,0,0,.65))`);
  if (f.glow > 0.5) filters.push(`drop-shadow(0 0 ${f.glow}px ${color(e.strokeWidth ? e.stroke : f.color === "transparent" ? e.stroke : f.color, theme)})`);
  s.filter = filters.join(" ");
  const r = (1 - f.reveal) * 100;
  s.clipPath = f.reveal >= 1 ? "" :
    f.revealDir === "right" ? `inset(-50% -50% -50% ${r}%)` :
    f.revealDir === "up" ? `inset(-50% -50% ${r}% -50%)` :
    f.revealDir === "down" ? `inset(${r}% -50% -50% -50%)` : `inset(-50% ${r}% -50% -50%)`;
  const chars = node.querySelectorAll<HTMLElement>("[data-ch]");
  if (chars.length) {
    const n = Math.round(f.chars * chars.length);
    chars.forEach((c, i) => (c.style.visibility = i < n ? "visible" : "hidden"));
  }
  (node as HTMLElement & { __draw?: (t: number) => void }).__draw?.(t);
}

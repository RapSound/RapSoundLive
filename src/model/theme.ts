import type { Theme } from "./types";

export const COLOR_TOKENS = ["$bg", "$surface", "$primary", "$secondary", "$accent", "$text", "$muted"] as const;
export const TOKEN_LABEL: Record<string, string> = {
  $bg: "Fond", $surface: "Surface", $primary: "Principale", $secondary: "Secondaire", $accent: "Accent", $text: "Texte", $muted: "Discret",
};

export function color(value: string | undefined, theme: Theme): string {
  if (!value) return "transparent";
  if (value.startsWith("$")) return (theme as unknown as Record<string, string>)[value.slice(1)] ?? "#ffffff";
  return value;
}

export const font = (value: string | undefined, theme: Theme) => {
  const f = value === "$display" ? theme.fontDisplay : value === "$body" || !value ? theme.fontBody : value;
  return `"${f}", "Barlow Condensed", system-ui, sans-serif`;
};

type RGB = [number, number, number];
const hex = (c: RGB) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const lum = ([r, g, b]: RGB) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const sat = ([r, g, b]: RGB) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Analyse les couleurs dominantes d'une image et en déduit les jetons du thème. */
export async function analyseImage(blob: Blob): Promise<{ swatches: string[]; theme: Partial<Theme> }> {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = 120;
  c.height = Math.max(1, Math.round((120 * bmp.height) / bmp.width));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const buckets = new Map<number, { n: number; s: RGB }>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    const b = buckets.get(k) ?? { n: 0, s: [0, 0, 0] as RGB };
    b.n++; b.s[0] += d[i]; b.s[1] += d[i + 1]; b.s[2] += d[i + 2];
    buckets.set(k, b);
  }
  const all = [...buckets.values()].map((b) => ({ n: b.n, c: b.s.map((v) => v / b.n) as RGB })).sort((a, b) => b.n - a.n);
  if (!all.length) throw new Error("Image vide");
  const distinct: typeof all = [];
  for (const x of all) if (distinct.every((y) => dist(x.c, y.c) > 55)) distinct.push(x);
  const top = distinct.slice(0, 24);
  const darkest = [...top].sort((a, b) => lum(a.c) - lum(b.c))[0].c;
  const bg = lum(darkest) > 0.2 ? mix(darkest, [0, 0, 0], 0.8) : darkest;
  const vivid = [...top].sort((a, b) => sat(b.c) * (0.4 + lum(b.c)) * Math.log(b.n + 2) - sat(a.c) * (0.4 + lum(a.c)) * Math.log(a.n + 2)).map((x) => x.c);
  const primary = vivid[0];
  const secondary = vivid.find((v) => dist(v, primary) > 90 && dist(v, bg) > 70) ?? mix(primary, [255, 255, 255], 0.45);
  const accent = vivid.find((v) => dist(v, primary) > 60 && dist(v, secondary) > 60 && lum(v) > 0.45) ?? mix(primary, [255, 255, 255], 0.6);
  const lightest = [...top].sort((a, b) => lum(b.c) - lum(a.c))[0].c;
  const text = lum(lightest) > 0.75 && sat(lightest) < 0.25 ? lightest : mix(lightest, [255, 255, 255], 0.88);
  return {
    swatches: top.slice(0, 8).map((x) => hex(x.c)),
    theme: {
      bg: hex(bg), surface: hex(mix(bg, primary, 0.14)), primary: hex(primary), secondary: hex(secondary),
      accent: hex(accent), text: hex(text), muted: hex(mix(text, bg, 0.35)),
    },
  };
}

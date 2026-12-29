import type { Clip, ClipType, El, ElType, Project, Scene, SceneKey, Transition, Theme } from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);
export const W = 1920;
export const H = 1080;

export function clip(type: ClipType, start = 0, duration = 0.7, over: Partial<Clip> = {}): Clip {
  return { id: uid(), type, start, duration, ease: "easeOut", dir: "left", amount: 1, ...over };
}

const NAMES: Record<ElType, string> = {
  rect: "Rectangle", ellipse: "Cercle", line: "Ligne", polygon: "Polygone", star: "Étoile", path: "Forme libre",
  ring: "Anneau", bar: "Barre", chart: "Graphique", text: "Texte", image: "Image", video: "Vidéo", particles: "Particules",
  waves: "Ondes", sweep: "Balayage lumineux", list: "Classement", chat: "Chat", timer: "Chronomètre", notification: "Notification",
};

export function el(type: ElType, over: Partial<El> = {}): El {
  const base: El = {
    id: uid(), type, name: NAMES[type], x: 760, y: 390, w: 400, h: 300, rotation: 0, opacity: 1,
    fill: "$primary", gradientAngle: 90, stroke: "$text", strokeWidth: 0, radius: 0, shadow: 0, glow: 0, halo: 0,
    blur: 0, brightness: 1, contrast: 1, saturate: 1, grayscale: 0, mask: "none", start: 0, end: null, clips: [], tracks: {},
  };
  const byType: Partial<Record<ElType, Partial<El>>> = {
    text: { w: 800, h: 130, x: 560, y: 475, text: "Nouveau texte", font: "$display", fontSize: 90, fontWeight: 400, letterSpacing: 1, lineHeight: 1.1, align: "center", fill: "$text", fit: true },
    line: { h: 6, w: 600, x: 660, y: 537 },
    ellipse: { w: 300, h: 300, x: 810 },
    polygon: { sides: 6, w: 300, x: 810 },
    star: { sides: 5, w: 300, x: 810 },
    path: { points: "0,20 70,0 100,45 80,100 10,85", w: 320, x: 800 },
    ring: { w: 300, h: 300, x: 810, thickness: 18 },
    bar: { w: 700, h: 36, x: 610, y: 522, radius: 18, fill2: "$surface" },
    chart: { w: 700, h: 380, x: 610, y: 350 },
    image: { objectFit: "cover", focusY: 30, w: 420, h: 520, x: 750, y: 280, fill: "$surface" },
    video: { objectFit: "cover", w: 960, h: 540, x: 480, y: 270, fill: "$surface" },
    particles: { x: 0, y: 0, w: W, h: H, count: 60, speed: 1, size: 5, particle: "dust", fill: "$accent" },
    waves: { x: 660, y: 240, w: 600, h: 600, count: 4, speed: 1, thickness: 3, fill: "$accent" },
    sweep: { x: 0, y: 0, w: W, h: H, speed: 1, fill: "$accent", opacity: 0.18 },
    list: { x: 460, y: 220, w: 1000, h: 640, rows: 5, fill: "$surface", radius: 10, font: "$body", fontSize: 40 },
    chat: { x: 1520, y: 620, w: 370, h: 430, rows: 6, fill: "$surface", radius: 16, font: "$body", fontSize: 24, opacity: 0.95 },
    timer: { x: 810, y: 60, w: 300, h: 130, font: "$display", fontSize: 110, fill: "$text" },
    notification: { x: 660, y: 920, w: 600, h: 100, fill: "$accent", radius: 50, font: "$body", fontSize: 34 },
  };
  return { ...base, ...byType[type], ...over };
}

export const txt = (text: string, x: number, y: number, w: number, h: number, size: number, over: Partial<El> = {}) =>
  el("text", { text, x, y, w, h, fontSize: size, name: text.slice(0, 26), ...over });

export const transition = (over: Partial<Transition> = {}): Transition => ({
  type: "fade", duration: 0.5, speed: 1, direction: "left", intensity: 1, ease: "easeInOut", ...over,
});

export const TRANSITION_LEVELS: { id: string; label: string; t: Partial<Transition> }[] = [
  { id: "simple", label: "Ordinaire (rapide)", t: { type: "fade", duration: 0.35, intensity: 0.6 } },
  { id: "important", label: "Moment important", t: { type: "panels", duration: 0.8, intensity: 1 } },
  { id: "reveal", label: "Révélation majeure", t: { type: "flash", duration: 1.2, intensity: 1.5 } },
];

/** Portrait + cadre + nom groupés : chaque pièce reste animable séparément. */
export type ArtistStyle = "poster" | "medallion" | "banner" | "slant";
export const ARTIST_STYLES: { id: ArtistStyle; label: string }[] = [
  { id: "poster", label: "Affiche verticale" },
  { id: "medallion", label: "Médaillon" },
  { id: "banner", label: "Bannière horizontale" },
  { id: "slant", label: "Duel incliné" },
];

export function artistCard(who: "artistA" | "artistB", x: number, y: number, style: ArtistStyle = "poster", delay = 0.2): El[] {
  if (style === "slant") return artistCard(who, x, y, "poster", delay).map((e) => ({ ...e, rotation: who === "artistA" ? -5 : 5 }));
  const g = { groupId: uid(), groupName: who === "artistA" ? "Artiste A" : "Artiste B" };
  const color = who === "artistA" ? "$primary" : "$secondary";
  const dir = who === "artistA" ? "left" : "right";
  const L = who === "artistA" ? "A" : "B";
  const img = (o: Partial<El>) => el("image", { ...g, name: `Portrait ${L}`, src: `{{${who}.portrait}}`, clips: [clip("slideIn", delay, 0.7, { dir })], ...o });
  const frame = (type: ElType, o: Partial<El>) => el(type, { ...g, name: `Cadre ${L}`, fill: "transparent", stroke: color, strokeWidth: 6, glow: 18, clips: [clip("zoomIn", delay + 0.15, 0.6, { amount: 0.3 })], ...o });
  const name = (o: Partial<El>) => txt(`{{${who}.name}}`, 0, 0, 10, 10, 72, { ...g, name: `Nom ${L}`, uppercase: true, clips: [clip("reveal", delay + 0.45, 0.6)], ...o });
  const info = (o: Partial<El>) => txt(`{{${who}.info}}`, 0, 0, 10, 10, 30, { ...g, name: `Infos ${L}`, font: "$body", fill: "$muted", clips: [clip("fadeIn", delay + 0.8, 0.5)], ...o });
  if (style === "medallion")
    return [
      img({ x: x + 40, y: y + 40, w: 360, h: 360, mask: "circle" }),
      frame("ellipse", { x: x + 20, y: y + 20, w: 400, h: 400 }),
      name({ x: x - 30, y: y + 450, w: 500, h: 90 }),
      info({ x: x - 30, y: y + 540, w: 500, h: 45 }),
    ];
  if (style === "banner")
    return [
      el("rect", { ...g, name: `Fond ${L}`, x, y, w: 800, h: 240, fill: "$surface", radius: 16, clips: [clip("slideIn", delay, 0.6, { dir })] }),
      img({ x: x + 16, y: y + 16, w: 208, h: 208, radius: 10 }),
      frame("rect", { x, y, w: 800, h: 240, radius: 16, strokeWidth: 4 }),
      name({ x: x + 250, y: y + 50, w: 530, h: 100, align: "left" }),
      info({ x: x + 250, y: y + 155, w: 530, h: 45, align: "left" }),
    ];
  return [
    img({ x, y, w: 500, h: 600, radius: 18 }),
    frame("rect", { x: x - 14, y: y - 14, w: 528, h: 628, radius: 26 }),
    name({ x: x - 10, y: y + 630, w: 520, h: 95 }),
    info({ x: x - 10, y: y + 725, w: 520, h: 45 }),
  ];
}

const shared = (e: El, id: string): El => ({ ...e, id: uid(), sharedId: id });

function commons(withChat: boolean): El[] {
  const list = [
    shared(el("rect", { name: "Fond de plateau", x: 0, y: 0, w: W, h: H, fill: "$surface", fill2: "$bg", gradientAngle: 180, locked: true }), "bg"),
    shared(el("polygon", { name: "Décor hexagonal", sides: 6, x: -260, y: 560, w: 760, h: 760, fill: "transparent", stroke: "$primary", strokeWidth: 3, opacity: 0.18, locked: true }), "decoL"),
    shared(el("polygon", { name: "Décor hexagonal droit", sides: 6, x: 1420, y: -300, w: 760, h: 760, fill: "transparent", stroke: "$secondary", strokeWidth: 3, opacity: 0.18, locked: true }), "decoR"),
    shared(el("particles", { name: "Poussière lumineuse", count: 45, opacity: 0.45, locked: true }), "dust"),
    shared(txt("RAPSOUND LIVE", 40, 34, 430, 72, 56, { name: "Logo", align: "left" }), "logo"),
    shared(txt("AWARDS 2026", 42, 104, 430, 36, 27, { name: "Identité du live", align: "left", fill: "$muted", letterSpacing: 9, font: "$body", fontWeight: 600 }), "identity"),
  ];
  if (withChat) list.push(shared(el("chat", { name: "Chat du live" }), "chat"));
  return list;
}

const title = (t: string, y = 70, size = 96) =>
  txt(t, 460, y, 1000, 130, size, { clips: [clip("slideIn", 0.1, 0.6, { dir: "up", amount: 0.3 })] });

export const SCENE_DEFS: { key: SceneKey; name: string }[] = [
  { key: "intro", name: "Introduction" },
  { key: "participants", name: "Présentation des participants" },
  { key: "duel", name: "Choix du duel" },
  { key: "vote", name: "Vote en cours" },
  { key: "winner", name: "Révélation du gagnant" },
  { key: "ranking", name: "Classement" },
  { key: "top5", name: "TOP 5 final" },
  { key: "outro", name: "Clôture" },
];

function sceneElements(key: SceneKey | "empty"): El[] {
  switch (key) {
    case "intro":
      return [...commons(false).filter((e) => e.sharedId !== "logo" && e.sharedId !== "identity"),
        el("waves", { x: 510, y: 90, w: 900, h: 900, opacity: 0.35 }),
        txt("RAPSOUND", 260, 270, 1400, 270, 260, { name: "Titre principal", clips: [clip("zoomIn", 0.2, 1.1, { ease: "elastic", amount: 0.6 })] }),
        txt("LIVE AWARDS", 260, 550, 1400, 130, 110, { letterSpacing: 24, clips: [clip("reveal", 1, 0.9)] }),
        el("line", { x: 710, y: 720, w: 500, fill: "$primary", fill2: "$secondary", glow: 14, clips: [clip("zoomIn", 1.5, 0.5)] }),
        txt("ÉDITION 2026", 560, 750, 800, 80, 48, { fill: "$muted", letterSpacing: 16, clips: [clip("fadeIn", 1.9, 0.8)] })];
    case "participants":
      return [...commons(true), title("LES PARTICIPANTS"),
        ...artistCard("artistA", 280, 240, "poster", 0.3), ...artistCard("artistB", 940, 240, "poster", 0.9)];
    case "duel":
      return [...commons(true), title("LE DUEL"),
        ...artistCard("artistA", 220, 240), ...artistCard("artistB", 1000, 240),
        txt("VS", 760, 450, 200, 180, 170, { fill: "$accent", glow: 30, clips: [clip("zoomIn", 1.1, 0.7, { ease: "bounce", amount: 1.5 })] })];
    case "vote":
      return [...commons(true),
        txt("VOTEZ MAINTENANT", 560, 40, 800, 80, 62, { clips: [clip("pulse", 0, 1.6, { loop: true, amount: 0.4, ease: "easeInOut" })] }),
        el("timer", { x: 810, y: 116, h: 100, fontSize: 92 }),
        ...artistCard("artistA", 220, 240), ...artistCard("artistB", 1000, 240),
        txt("{{artistA.percent}} %", 725, 410, 260, 110, 88, { name: "Pourcentage A", fill: "$primary" }),
        txt("{{artistB.percent}} %", 725, 550, 260, 110, 88, { name: "Pourcentage B", fill: "$secondary" }),
        el("bar", { name: "Barre de vote", bind: "artistA.percent", x: 220, y: 1010, w: 1280, h: 30, fill2: "$secondary" }),
        txt("{{totalVotes}} votes", 725, 690, 260, 50, 32, { name: "Compteur de votes", font: "$body", fill: "$muted" })];
    case "winner":
      return [...commons(false),
        el("particles", { name: "Confettis", particle: "confetti", count: 130, size: 12, fill: "$accent", start: 0.9 }),
        el("waves", { x: 510, y: 90, w: 900, h: 900, start: 1, opacity: 0.4 }),
        txt("{{winner.label}}", 460, 60, 1000, 110, 80, { name: "Titre résultat", clips: [clip("fadeIn", 0.1, 0.5)] }),
        el("image", { name: "Portrait gagnant", src: "{{winner.portrait}}", x: 710, y: 200, w: 500, h: 580, radius: 20, stroke: "$accent", strokeWidth: 6, glow: 45, clips: [clip("zoomIn", 0.7, 0.9, { ease: "elastic", amount: 0.8 })] }),
        txt("{{winner.name}}", 360, 810, 1200, 150, 140, { name: "Nom du gagnant", uppercase: true, clips: [clip("typewriter", 1.3, 0.9, { ease: "linear" })] }),
        txt("{{winner.percent}} % des votes", 660, 965, 600, 60, 38, { name: "Score gagnant", font: "$body", fill: "$muted", clips: [clip("fadeIn", 2, 0.5)] })];
    case "ranking":
      return [...commons(true), title("CLASSEMENT"),
        el("list", { bind: "ranking", rows: 7, y: 230, h: 760, clips: [clip("fadeIn", 0.3, 0.6)] }),
        txt("{{duels}} duels disputés", 40, 1000, 420, 50, 30, { name: "Nombre de duels", font: "$body", align: "left", fill: "$muted" })];
    case "top5":
      return [...commons(false), title("TOP 5 FINAL", 90, 130),
        el("sweep", { speed: 0.6 }),
        el("list", { bind: "top5", rows: 5, x: 410, w: 1100, y: 270, h: 700, fontSize: 52, clips: [clip("slideIn", 0.4, 0.8, { dir: "down" })] })];
    case "outro":
      return [...commons(false).filter((e) => e.sharedId !== "logo" && e.sharedId !== "identity"),
        txt("MERCI", 460, 300, 1000, 250, 250, { clips: [clip("zoomIn", 0.2, 0.9, { amount: 0.5 })] }),
        txt("RAPSOUND LIVE AWARDS 2026", 460, 580, 1000, 90, 56, { clips: [clip("fadeIn", 0.9, 0.8)] }),
        txt("À très bientôt", 560, 700, 800, 70, 40, { font: "$body", fill: "$muted", clips: [clip("typewriter", 1.6, 1)] })];
    default:
      return commons(false);
  }
}

const SCENE_TRANSITIONS: Partial<Record<SceneKey, Partial<Transition>>> = {
  participants: { type: "slide", duration: 0.55 },
  duel: { type: "panels", duration: 0.8 },
  winner: { type: "flash", duration: 1.2, intensity: 1.4 },
  ranking: { type: "wipe", duration: 0.6 },
  top5: { type: "light", duration: 1.1 },
};

export function makeScene(template: SceneKey | "empty", name?: string, mandatory = false): Scene {
  return {
    id: uid(),
    key: mandatory && template !== "empty" ? template : undefined,
    name: name ?? SCENE_DEFS.find((s) => s.key === template)?.name ?? "Nouvelle scène",
    duration: template === "vote" ? 15 : 8,
    transition: transition(template === "empty" ? {} : SCENE_TRANSITIONS[template]),
    elements: sceneElements(template),
  };
}

/** Thème neutre en attendant l'image de référence de l'utilisateur. */
export const NEUTRAL_THEME: Theme = {
  bg: "#08090b", surface: "#1a1c22", primary: "#f1f1ee", secondary: "#8d929e", accent: "#ffffff",
  text: "#fafafa", muted: "#a3a7b1", fontDisplay: "Anton", fontBody: "Barlow Condensed",
};

export function newProject(): Project {
  return {
    version: 1, id: uid(), name: "RapSound LIVE Awards 2026", rev: 1, theme: { ...NEUTRAL_THEME },
    scenes: SCENE_DEFS.map((s) => makeScene(s.key, s.name, true)),
    audio: [], library: [], presets: [], fonts: [],
  };
}

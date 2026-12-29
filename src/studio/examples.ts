import { clip, el, artistCard, makeScene, txt } from "../model/factory";
import type { Clip, Scene } from "../model/types";

export const ANIM_EXAMPLES: [string, (end: number) => Clip[]][] = [
  ["Entrée héroïque", () => [clip("slideIn", 0.2, 0.8, { dir: "left" }), clip("pulse", 1.2, 1.4, { loop: true, ease: "easeInOut" })]],
  ["Impact", () => [clip("zoomIn", 0.2, 0.35), clip("flash", 0.5, 0.4), clip("shake", 0.55, 0.6)]],
  ["Annonce glitch", () => [clip("glitch", 0.2, 0.8), clip("typewriter", 0.2, 1.2, { ease: "linear" })]],
  ["Vainqueur", () => [clip("bounce", 0.3, 1), clip("flash", 1.3, 0.5), clip("pulse", 1.8, 1.2, { loop: true })]],
  ["Entrée et sortie", (end) => [clip("fadeIn", 0, 0.7), clip("slideOut", Math.max(0.7, end - 0.8), 0.8, { dir: "right" })]],
  ["Révélation", () => [clip("reveal", 0.4, 0.9), clip("zoomIn", 0.4, 1.2, { amount: 0.3 })]],
];

/** Scène prête à l'emploi : Keryan contre SoundBoy, avec ses variables. */
export function duelExample(): Scene {
  const scene = makeScene("empty", "Exemple : duel");
  scene.duration = 10;
  const side = (L: "A" | "B", name: string, pct: number, x: number) => [
    ...artistCard(L === "A" ? "artistA" : "artistB", x, 90, "poster", L === "A" ? 0.2 : 0.5).map((e) =>
      e.type === "image" ? { ...e, varName: "portrait" + L }
        : e.name === `Nom ${L}` ? { ...e, text: name, varName: "nom" + L } : e),
    txt(`${pct} %`, x, 900, 420, 80, 64, { name: "Pourcentage " + L, varName: "pct" + L, varValue: `${pct} %`, clips: [clip("zoomIn", 1.6, 0.6)] }),
    el("bar", { name: "Barre " + L, x, y: 1000, w: 420, h: 24, varName: "pct" + L, varValue: `${pct} %`, clips: [clip("reveal", 1.8, 1.2)] }),
  ];
  const versus = txt("VS", 760, 390, 400, 240, 190, { name: "VS", fill: "$accent", clips: [clip("zoomIn", 1, 0.4), clip("shake", 1.4, 0.6)] });
  versus.tracks = { scale: [{ t: 2, v: 1, ease: "easeInOut" }, { t: 3, v: 1.2, ease: "easeInOut" }, { t: 4, v: 1, ease: "easeInOut" }] };
  scene.elements = [...side("A", "KERYAN", 63, 200), ...side("B", "SOUNDBOY", 37, 1300), versus];
  return scene;
}

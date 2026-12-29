import { useState } from "react";
import { Type, Image, Square, Circle, Minus, Hexagon, Star, Spline, CircleDashed, BarChart3, Sparkles, Waves, Sun, ListOrdered, MessageSquare, Timer, Bell, Trash2, User, Gauge, Frame, type LucideIcon } from "lucide-react";
import type { El, ElType } from "../model/types";
import { ARTIST_STYLES, artistCard, clip, el, uid, type ArtistStyle } from "../model/factory";
import { addElements, cloneEls, getState, patchEls, selected, toast, update, useStore } from "../state/store";
import { addAsset, importImage } from "../state/assets";
import { Btn, FileButton, IconBtn, Section, Select } from "./ui";

export type AddCategory = "all" | "text" | "image" | "shapes" | "frames" | "masks" | "effects";

export async function addImageFile(file: File, over: Partial<El> = {}) {
  try {
    const a = await importImage(file);
    const k = Math.min(1, 700 / a.w, 700 / a.h);
    const w = Math.round(a.w * k), h = Math.round(a.h * k);
    addElements([el("image", { src: "asset:" + a.id, name: file.name.slice(0, 30), w, h, x: (1920 - w) / 2, y: (1080 - h) / 2, ...over })]);
  } catch (e) {
    toast((e as Error).message || "Image illisible.");
  }
}

function Tile({ icon: I, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="ui-btn flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 p-1 text-zinc-200">
      <I size={20} />
      <span className="text-center text-[10px] leading-tight">{label}</span>
    </button>
  );
}
const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-3 gap-2">{children}</div>;

export function AddPanel({ category, setCategory }: { category: AddCategory; setCategory: (c: AddCategory) => void }) {
  const library = useStore((s) => s.project.library);
  const [style, setStyle] = useState<ArtistStyle>("poster");
  const add = (type: ElType, over: Partial<El> = {}) => () => addElements([el(type, over)]);
  const show = (c: AddCategory) => category === "all" || category === c;
  const artist = (who: "artistA" | "artistB") => () => addElements(artistCard(who, who === "artistA" ? 220 : 1000, style === "banner" ? 420 : 200, style));

  return (
    <div>
      <div className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-white/10 bg-zinc-900 p-2">
        {([["all", "Tout"], ["text", "Texte"], ["image", "Image"], ["shapes", "Formes"], ["frames", "Cadres"], ["masks", "Masques"], ["effects", "Effets"]] as const).map(([id, l]) => (
          <button key={id} onClick={() => setCategory(id)} className={`ui-btn min-h-9 shrink-0 rounded-full px-3 text-xs ${category === id ? "bg-sky-500 text-slate-950" : "bg-white/5 text-zinc-300"}`}>{l}</button>
        ))}
      </div>

      {show("text") && (
        <Section title="Textes">
          <Grid>
            <Tile icon={Type} label="Titre" onClick={add("text", { text: "TITRE", fontSize: 140, h: 180, y: 450 })} />
            <Tile icon={Type} label="Sous-titre" onClick={add("text", { text: "Sous-titre", fontSize: 64 })} />
            <Tile icon={Type} label="Information" onClick={add("text", { text: "Information", fontSize: 36, font: "$body", h: 60 })} />
            <Tile icon={User} label="Nom d'artiste" onClick={add("text", { text: "{{artistA.name}}", name: "Nom artiste A", uppercase: true })} />
            <Tile icon={Gauge} label="Compteur" onClick={add("text", { text: "{{totalVotes}} votes", name: "Compteur de votes" })} />
            <Tile icon={Square} label="Étiquette" onClick={() => {
              const groupId = uid(), g = { groupId, groupName: "Étiquette" };
              addElements([el("rect", { ...g, x: 760, y: 500, w: 400, h: 80, radius: 40 }), el("text", { ...g, x: 780, y: 508, w: 360, h: 64, text: "ÉTIQUETTE", fontSize: 40, fill: "$bg" })]);
            }} />
            <Tile icon={MessageSquare} label="Message défilant" onClick={add("text", { text: "Votre message défile ici  •  RapSound LIVE", x: 0, y: 1000, w: 1920, h: 70, fontSize: 40, fit: false, clips: [clip("scroll", 0, 10, { loop: true, ease: "linear" })] })} />
          </Grid>
        </Section>
      )}

      {show("image") && (
        <Section title="Images, logos, portraits, arrière-plans">
          <div className="grid gap-2">
            <FileButton accept="image/*" onFile={(f) => addImageFile(f)}><Image size={16} />Importer une image / un logo</FileButton>
            <FileButton accept="image/*" onFile={(f) => addImageFile(f, { x: 0, y: 0, w: 1920, h: 1080, name: "Arrière-plan", locked: true })}><Image size={16} />Importer un arrière-plan</FileButton>
            <FileButton accept="video/*" onFile={async (f) => addElements([el("video", { src: "asset:" + (await addAsset(f)), name: f.name.slice(0, 30) })])}><Image size={16} />Importer une vidéo</FileButton>
          </div>
          <Select label="Modèle" value={style} options={ARTIST_STYLES.map((s) => [s.id, s.label] as const)} onChange={setStyle} />
          <Grid>
            <Tile icon={User} label="Artiste A (modèle)" onClick={artist("artistA")} />
            <Tile icon={User} label="Artiste B (modèle)" onClick={artist("artistB")} />
            <Tile icon={Image} label="Portrait seul" onClick={add("image", { src: "{{artistA.portrait}}", name: "Portrait A" })} />
          </Grid>
        </Section>
      )}

      {show("shapes") && (
        <Section title="Formes">
          <Grid>
            <Tile icon={Square} label="Rectangle" onClick={add("rect")} />
            <Tile icon={Circle} label="Cercle" onClick={add("ellipse")} />
            <Tile icon={Minus} label="Ligne" onClick={add("line")} />
            <Tile icon={Hexagon} label="Polygone" onClick={add("polygon")} />
            <Tile icon={Star} label="Étoile" onClick={add("star")} />
            <Tile icon={Spline} label="Forme libre" onClick={add("path")} />
            <Tile icon={CircleDashed} label="Anneau" onClick={add("ring")} />
            <Tile icon={Minus} label="Barre de progression" onClick={add("bar", { bind: "artistA.percent" })} />
          </Grid>
        </Section>
      )}

      {show("frames") && (
        <Section title="Cadres et contours">
          <Grid>
            <Tile icon={Frame} label="Cadre fin" onClick={add("rect", { name: "Cadre", fill: "transparent", strokeWidth: 3, w: 600, h: 400, x: 660, y: 340 })} />
            <Tile icon={Frame} label="Cadre lumineux" onClick={add("rect", { name: "Cadre lumineux", fill: "transparent", stroke: "$primary", strokeWidth: 8, radius: 24, glow: 30, w: 600, h: 400, x: 660, y: 340 })} />
            <Tile icon={Circle} label="Médaillon" onClick={add("ellipse", { name: "Cadre rond", fill: "transparent", stroke: "$accent", strokeWidth: 10, w: 420, h: 420 })} />
            <Tile icon={Hexagon} label="Cadre hexagonal" onClick={add("polygon", { name: "Cadre hexagonal", fill: "transparent", stroke: "$primary", strokeWidth: 8, w: 440, h: 440 })} />
            <Tile icon={Square} label="Panneau" onClick={add("rect", { name: "Panneau", fill: "$surface", radius: 20, shadow: 40, w: 700, h: 420, x: 610, y: 330 })} />
          </Grid>
        </Section>
      )}

      {show("masks") && (
        <Section title="Masques">
          <p className="text-xs text-zinc-500">Appliquer à la sélection :</p>
          <Grid>
            {([["none", "Aucun"], ["circle", "Cercle"], ["hexagon", "Hexagone"], ["diamond", "Losange"], ["slant", "Oblique"], ["arch", "Arche"], ["fadeBottom", "Fondu bas"]] as const).map(([m, l]) => (
              <Btn key={m} onClick={() => {
                const s = selected();
                if (!s.length) return toast("Sélectionnez d'abord un élément.");
                patchEls(Object.fromEntries(s.map((x) => [x.id, { mask: m }])));
              }}>{l}</Btn>
            ))}
          </Grid>
        </Section>
      )}

      {show("effects") && (
        <Section title="Effets 2D">
          <Grid>
            <Tile icon={Sparkles} label="Particules" onClick={add("particles")} />
            <Tile icon={Sparkles} label="Étincelles" onClick={add("particles", { particle: "sparks", count: 90, speed: 1.5, name: "Étincelles" })} />
            <Tile icon={Sparkles} label="Confettis" onClick={add("particles", { particle: "confetti", count: 120, size: 12, name: "Confettis" })} />
            <Tile icon={Minus} label="Traînées" onClick={add("particles", { particle: "streaks", count: 30, name: "Traînées" })} />
            <Tile icon={Waves} label="Ondes" onClick={add("waves")} />
            <Tile icon={Sun} label="Balayage lumineux" onClick={add("sweep")} />
            <Tile icon={Sun} label="Halo" onClick={add("ellipse", { name: "Halo", fill: "transparent", halo: 200, w: 200, h: 200, x: 860, y: 440, blur: 0, stroke: "$primary" })} />
            <Tile icon={Sun} label="Lumière floue" onClick={add("ellipse", { name: "Lumière floue", blur: 60, opacity: 0.45, blend: "screen", w: 600, h: 600, x: 660, y: 240 })} />
            <Tile icon={Sun} label="Flash" onClick={add("rect", { name: "Flash", x: 0, y: 0, w: 1920, h: 1080, fill: "$accent", opacity: 0, locked: true, tracks: { opacity: [{ t: 0, v: 0, ease: "linear" }, { t: 0.1, v: 0.9, ease: "easeOut" }, { t: 0.6, v: 0, ease: "easeOut" }] } })} />
          </Grid>
        </Section>
      )}

      {(category === "all") && (
        <Section title="Données du direct">
          <Grid>
            <Tile icon={Timer} label="Chrono" onClick={add("timer")} />
            <Tile icon={ListOrdered} label="TOP 5" onClick={add("list", { bind: "top5", name: "TOP 5" })} />
            <Tile icon={ListOrdered} label="Classement" onClick={add("list", { bind: "ranking", rows: 8 })} />
            <Tile icon={MessageSquare} label="Chat" onClick={add("chat")} />
            <Tile icon={Bell} label="Notification" onClick={add("notification", { clips: [clip("slideIn", 0.3, 0.6, { dir: "down" })] })} />
            <Tile icon={BarChart3} label="Graphique" onClick={add("chart")} />
            <Tile icon={CircleDashed} label="Jauge de vote" onClick={add("ring", { bind: "artistA.percent", name: "Jauge A" })} />
          </Grid>
        </Section>
      )}

      <Section title="Ma bibliothèque">
        <Btn className="w-full" onClick={() => {
          const s = selected();
          if (!s.length) return toast("Sélectionnez les éléments à enregistrer.");
          const name = prompt("Nom du modèle", s[0].groupName ?? s[0].name);
          if (name) update((p) => ({ ...p, library: [...p.library, { id: uid(), name, elements: structuredClone(s) }] }));
        }}>Enregistrer la sélection comme modèle</Btn>
        {library.map((item) => (
          <div key={item.id} className="flex items-center gap-1">
            <Btn className="min-w-0 flex-1 truncate" onClick={() => addElements(cloneEls(getState().project.library.find((x) => x.id === item.id)!.elements))}>{item.name}</Btn>
            <IconBtn label="Retirer" onClick={() => update((p) => ({ ...p, library: p.library.filter((x) => x.id !== item.id) }))}><Trash2 size={16} /></IconBtn>
          </div>
        ))}
        {!library.length && <p className="text-xs text-zinc-500">Vos modèles d'artistes, cadres et compositions apparaîtront ici.</p>}
      </Section>
    </div>
  );
}

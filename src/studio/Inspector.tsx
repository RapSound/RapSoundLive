import { AlignStartVertical, AlignCenterVertical, AlignEndVertical, AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal, AlignLeft, AlignCenter, AlignRight, ChevronUp, ChevronDown, ChevronsUp, ChevronsDown, Link2Off, Link2, Group, Ungroup, AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter } from "lucide-react";
import type { AnimProp, El, MaskKind } from "../model/types";
import { uid } from "../model/factory";
import { animatedPatch, clock, getState, patchEls, scene, selected, setElements, toast, update, useScene, useStore } from "../state/store";
import { evaluate } from "../engine/animate";
import { importMedia } from "../state/assets";
import { Btn, ColorField, FileButton, IconBtn, Num, Section, Select, Toggle } from "./ui";

export function align(mode: "l" | "cx" | "r" | "t" | "cy" | "b" | "dh" | "dv") {
  const s = selected().filter((e) => !e.locked);
  if (!s.length) return;
  const single = s.length === 1 || (!!s[0].groupId && s.every((e) => e.groupId === s[0].groupId));
  const bx = Math.min(...s.map((e) => e.x)), by = Math.min(...s.map((e) => e.y));
  const br = Math.max(...s.map((e) => e.x + e.w)), bb = Math.max(...s.map((e) => e.y + e.h));
  const ref = single ? { x: 0, y: 0, r: 1920, b: 1080 } : { x: bx, y: by, r: br, b: bb };
  const patches: Record<string, (e: El) => Partial<El>> = {};
  if (mode === "dh" || mode === "dv") {
    const ax = mode === "dh" ? "x" : "y", size = mode === "dh" ? "w" : "h";
    if (s.length < 3) return toast("Sélectionnez au moins 3 éléments à répartir.");
    const sorted = [...s].sort((a, b) => a[ax] + a[size] / 2 - (b[ax] + b[size] / 2));
    const c0 = sorted[0][ax] + sorted[0][size] / 2, last = sorted[sorted.length - 1], c1 = last[ax] + last[size] / 2;
    sorted.forEach((e, i) => (patches[e.id] = (el) => animatedPatch(el, { [ax]: Math.round(c0 + ((c1 - c0) * i) / (sorted.length - 1) - el[size] / 2) })));
  } else {
    // Un groupe seul s'aligne sur le plateau en conservant sa disposition.
    for (const e of s) {
      const g = single && s.length > 1;
      const x = g ? bx : e.x, w = g ? br - bx : e.w, y = g ? by : e.y, h = g ? bb - by : e.h;
      const dx = mode === "l" ? ref.x - x : mode === "r" ? ref.r - x - w : mode === "cx" ? (ref.x + ref.r - w) / 2 - x : 0;
      const dy = mode === "t" ? ref.y - y : mode === "b" ? ref.b - y - h : mode === "cy" ? (ref.y + ref.b - h) / 2 - y : 0;
      patches[e.id] = (el) => animatedPatch(el, { x: Math.round(el.x + dx), y: Math.round(el.y + dy) });
    }
  }
  patchEls(patches);
}

export function reorder(where: "up" | "down" | "top" | "bottom") {
  const ids = new Set(getState().selection);
  if (!ids.size) return;
  setElements((els) => {
    if (where === "top") return [...els.filter((e) => !ids.has(e.id)), ...els.filter((e) => ids.has(e.id))];
    if (where === "bottom") return [...els.filter((e) => ids.has(e.id)), ...els.filter((e) => !ids.has(e.id))];
    const a = [...els];
    if (where === "up") { for (let i = a.length - 2; i >= 0; i--) if (ids.has(a[i].id) && !ids.has(a[i + 1].id)) [a[i], a[i + 1]] = [a[i + 1], a[i]]; }
    else for (let i = 1; i < a.length; i++) if (ids.has(a[i].id) && !ids.has(a[i - 1].id)) [a[i], a[i - 1]] = [a[i - 1], a[i]];
    return a;
  });
}

export function group() {
  const s = selected();
  if (s.length < 2) return toast("Activez la sélection multiple et choisissez au moins 2 éléments.");
  const groupId = uid();
  patchEls(Object.fromEntries(s.map((e) => [e.id, { groupId, groupName: "Groupe" }])));
}
export const ungroup = () => patchEls(Object.fromEntries(selected().map((e) => [e.id, { groupId: undefined, groupName: undefined }])));

export function toggleShared() {
  const s = selected();
  if (!s.length) return;
  if (s.every((e) => e.sharedId)) {
    patchEls(Object.fromEntries(s.map((e) => [e.id, { sharedId: undefined }])));
    toast("Version dissociée pour cette scène.");
  } else {
    const current = scene().id;
    const marked = s.map((e) => ({ ...e, sharedId: e.sharedId ?? uid() }));
    update((p) => ({
      ...p,
      scenes: p.scenes.map((sc) => sc.id === current
        ? { ...sc, elements: sc.elements.map((e) => marked.find((m) => m.id === e.id) ?? e) }
        : { ...sc, elements: [...sc.elements, ...marked.filter((m) => !sc.elements.some((e) => e.sharedId === m.sharedId)).map((m) => ({ ...structuredClone(m), id: uid() }))] }),
    }));
    toast("Élément partagé avec toutes les scènes.");
  }
}

const DATA_FIELDS = [
  ["", "Insérer une donnée…"], ["{{artistA.name}}", "Nom artiste A"], ["{{artistB.name}}", "Nom artiste B"],
  ["{{artistA.percent}} %", "Pourcentage A"], ["{{artistB.percent}} %", "Pourcentage B"],
  ["{{artistA.votes}}", "Votes A"], ["{{artistB.votes}}", "Votes B"], ["{{totalVotes}}", "Total des votes"],
  ["{{winner.name}}", "Nom du gagnant"], ["{{winner.label}}", "Libellé du résultat"], ["{{duels}}", "Nombre de duels"], ["{{notification}}", "Notification"],
] as const;

export function Arrange() {
  const icons = [["l", AlignStartVertical, "Aligner à gauche"], ["cx", AlignCenterVertical, "Centrer horizontalement"], ["r", AlignEndVertical, "Aligner à droite"], ["t", AlignStartHorizontal, "Aligner en haut"], ["cy", AlignCenterHorizontal, "Centrer verticalement"], ["b", AlignEndHorizontal, "Aligner en bas"], ["dh", AlignHorizontalDistributeCenter, "Répartir horizontalement"], ["dv", AlignVerticalDistributeCenter, "Répartir verticalement"]] as const;
  return (
    <Section title="Alignement et ordre">
      <div className="grid grid-cols-4">{icons.map(([m, I, l]) => <IconBtn key={m} label={l} onClick={() => align(m)}><I size={18} /></IconBtn>)}</div>
      <div className="grid grid-cols-4">
        <IconBtn label="Premier plan" onClick={() => reorder("top")}><ChevronsUp size={18} /></IconBtn>
        <IconBtn label="Avancer" onClick={() => reorder("up")}><ChevronUp size={18} /></IconBtn>
        <IconBtn label="Reculer" onClick={() => reorder("down")}><ChevronDown size={18} /></IconBtn>
        <IconBtn label="Arrière-plan" onClick={() => reorder("bottom")}><ChevronsDown size={18} /></IconBtn>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={group}><Group size={16} />Grouper</Btn>
        <Btn onClick={ungroup}><Ungroup size={16} />Dégrouper</Btn>
      </div>
    </Section>
  );
}

export function Inspector() {
  const sc = useScene();
  const selection = useStore((s) => s.selection);
  const fonts = useStore((s) => s.project.fonts);
  const theme = useStore((s) => s.project.theme);
  const sel = sc.elements.filter((e) => selection.includes(e.id));
  if (!sel.length)
    return (
      <div className="space-y-2 p-4 text-sm text-zinc-400">
        <p>Touchez un élément du plateau pour afficher ses réglages.</p>
        <p className="text-xs">Deux doigts : zoom et déplacement. Double appui : modifier un texte.</p>
      </div>
    );
  const e = sel[sel.length - 1];
  const f = evaluate(e, clock.time, true, theme);
  const isShape = ["rect", "ellipse", "line", "polygon", "star", "path"].includes(e.type);
  const isText = e.type === "text";
  const set = (p: Partial<El>, key: string) => patchEls(Object.fromEntries(sel.map((x) => [x.id, p])), key + selection.join());
  const anim = (prop: AnimProp, v: number | string) => patchEls(Object.fromEntries(sel.map((x) => [x.id, (el: El) => animatedPatch(el, { [prop]: v })])), prop + selection.join());

  return (
    <div>
      <Section title={sel.length > 1 ? `${sel.length} éléments` : "Élément"}>
        {sel.length === 1 && <input className="ui-input w-full" aria-label="Nom" value={e.name} onChange={(ev) => set({ name: ev.target.value }, "name")} />}
        <Btn className="w-full" onClick={toggleShared}>{e.sharedId ? <><Link2Off size={16} />Dissocier de cette scène</> : <><Link2 size={16} />Partager sur toutes les scènes</>}</Btn>
        {e.sharedId && <p className="text-[11px] text-sky-300">Élément partagé : les changements s'appliquent à toutes les scènes.</p>}
      </Section>

      {isText && (
        <Section title="Texte">
          <textarea className="ui-input min-h-16 w-full" value={e.text} onChange={(ev) => set({ text: ev.target.value }, "text")} />
          <Select label="Donnée" value="" options={DATA_FIELDS} onChange={(v) => v && set({ text: v }, "bind")} />
          <Select label="Police" value={e.font ?? "$body"} onChange={(v) => set({ font: v }, "font")}
            options={[["$display", `Titre (${theme.fontDisplay})`], ["$body", `Courante (${theme.fontBody})`], ["Anton", "Anton"], ["Bebas Neue", "Bebas Neue"], ["Barlow Condensed", "Barlow Condensed"], ["Georgia", "Georgia"], ["Courier New", "Courier"], ["system-ui", "Système"], ...fonts.map((x) => [x.family, x.family] as const)]} />
          <Num label="Taille" value={e.fontSize!} min={8} max={500} slider onChange={(v) => set({ fontSize: v }, "fs")} />
          <Select label="Graisse" value={String(e.fontWeight)} options={[["300", "Fine"], ["400", "Normale"], ["600", "Demi-grasse"], ["700", "Grasse"], ["900", "Noire"]]} onChange={(v) => set({ fontWeight: +v }, "fw")} />
          <Num label="Espacement" value={e.letterSpacing ?? 0} min={-10} max={60} slider onChange={(v) => set({ letterSpacing: v }, "ls")} />
          <Num label="Interligne" value={e.lineHeight ?? 1.1} min={0.6} max={3} step={0.05} slider onChange={(v) => set({ lineHeight: v }, "lh")} />
          <div className="flex gap-1">
            <IconBtn label="Texte à gauche" active={e.align === "left"} onClick={() => set({ align: "left" }, "al")}><AlignLeft size={18} /></IconBtn>
            <IconBtn label="Texte centré" active={e.align === "center"} onClick={() => set({ align: "center" }, "al")}><AlignCenter size={18} /></IconBtn>
            <IconBtn label="Texte à droite" active={e.align === "right"} onClick={() => set({ align: "right" }, "al")}><AlignRight size={18} /></IconBtn>
          </div>
          <Toggle label="Majuscules" value={!!e.uppercase} onChange={(v) => set({ uppercase: v }, "up")} />
          <Toggle label="Réduire les noms trop longs" value={!!e.fit} onChange={(v) => set({ fit: v }, "fit")} />
          <Num label="Contour" value={e.textStroke ?? 0} min={0} max={30} slider onChange={(v) => set({ textStroke: v }, "ts")} />
        </Section>
      )}

      {(e.type === "image" || e.type === "video") && (
        <Section title="Image / portrait">
          <Select label="Source" value={e.src?.startsWith("{{") ? e.src : "file"} options={[["file", "Fichier importé"], ["{{artistA.portrait}}", "Portrait artiste A (direct)"], ["{{artistB.portrait}}", "Portrait artiste B (direct)"], ["{{winner.portrait}}", "Portrait gagnant (direct)"]]} onChange={(v) => set({ src: v === "file" ? undefined : v }, "src")} />
          <FileButton accept={e.type === "video" ? "video/*" : "image/*"} className="w-full" onFile={async (file) => {
            try { set({ src: "asset:" + (await importMedia(file)) }, "src"); } catch (err) { toast((err as Error).message); }
          }}>Remplacer le média</FileButton>
          <Select label="Cadrage" value={e.objectFit ?? "cover"} options={[["cover", "Remplir"], ["contain", "Contenir"]]} onChange={(v) => set({ objectFit: v }, "of")} />
          <Num label="Point focal Y" value={e.focusY ?? 50} min={0} max={100} slider onChange={(v) => set({ focusY: v }, "fy")} />
        </Section>
      )}

      <Section title="Géométrie">
        <div className="grid grid-cols-1 gap-1">
          <Num label="Position X" value={f.x} onChange={(v) => anim("x", v)} />
          <Num label="Position Y" value={f.y} onChange={(v) => anim("y", v)} />
          <Num label="Largeur" value={f.w} min={4} onChange={(v) => anim("w", v)} />
          <Num label="Hauteur" value={f.h} min={4} onChange={(v) => anim("h", v)} />
        </div>
        <Num label="Rotation" value={f.rotation} min={-360} max={360} slider onChange={(v) => anim("rotation", v)} />
        <Num label="Opacité" value={f.opacity} min={0} max={1} step={0.01} slider onChange={(v) => anim("opacity", v)} />
      </Section>

      <Section title="Apparence">
        {e.type !== "image" && <ColorField label={isText || e.type === "timer" ? "Couleur" : "Remplissage"} value={e.fill} onChange={(v) => anim("color", v)} />}
        {e.type === "image" && <ColorField label="Teinte de substitution" value={e.fill} onChange={(v) => anim("color", v)} allowNone={false} />}
        {(isShape || e.type === "bar" || e.type === "chart") && (
          <>
            <Toggle label={e.type === "bar" ? "Couleur du reste" : "Dégradé"} value={!!e.fill2} onChange={(v) => set({ fill2: v ? "$secondary" : undefined }, "g")} />
            {e.fill2 && <ColorField label="Seconde couleur" value={e.fill2} onChange={(v) => set({ fill2: v }, "fill2")} />}
            {e.fill2 && e.type !== "bar" && <Num label="Angle" value={e.gradientAngle} min={0} max={360} slider onChange={(v) => set({ gradientAngle: v }, "ga")} />}
          </>
        )}
        {(isShape || isText || e.type === "image" || e.type === "notification") && (
          <>
            <ColorField label="Couleur du contour" value={e.stroke} onChange={(v) => set({ stroke: v }, "st")} />
            {!isText && <Num label="Contour" value={e.strokeWidth} min={0} max={60} slider onChange={(v) => set({ strokeWidth: v }, "sw")} />}
          </>
        )}
        {["rect", "image", "bar", "list", "chat", "notification", "line"].includes(e.type) && <Num label="Arrondi" value={e.radius} min={0} max={300} slider onChange={(v) => set({ radius: v }, "r")} />}
        {(e.type === "polygon" || e.type === "star") && <Num label="Branches" value={e.sides ?? 5} min={3} max={24} slider onChange={(v) => set({ sides: Math.round(v) }, "sd")} />}
        {e.type === "path" && (
          <label className="block text-xs text-zinc-400">Points (x,y de 0 à 100)
            <textarea className="ui-input mt-1 w-full" value={e.points} onChange={(ev) => set({ points: ev.target.value }, "pts")} />
          </label>
        )}
        {(e.type === "ring" || e.type === "waves") && <Num label="Épaisseur" value={e.thickness ?? 10} min={1} max={150} slider onChange={(v) => set({ thickness: v }, "th")} />}
        {(e.type === "ring" || e.type === "bar") && <Select label="Donnée" value={e.bind ?? ""} options={[["", "Fixe"], ["artistA.percent", "Pourcentage A"], ["artistB.percent", "Pourcentage B"], ["timer", "Chronomètre (s)"]]} onChange={(v) => set({ bind: v || undefined }, "bd")} />}
        {e.type === "list" && <Select label="Source" value={e.bind ?? "ranking"} options={[["ranking", "Classement"], ["top5", "TOP 5"]]} onChange={(v) => set({ bind: v }, "bd")} />}
        {(e.type === "list" || e.type === "chat") && (
          <>
            <Num label="Lignes" value={e.rows ?? 5} min={1} max={15} slider onChange={(v) => set({ rows: Math.round(v) }, "rw")} />
            <Num label="Taille texte" value={e.fontSize ?? 30} min={10} max={100} slider onChange={(v) => set({ fontSize: v }, "fs")} />
          </>
        )}
        {(e.type === "timer" || e.type === "notification") && <Num label="Taille texte" value={e.fontSize ?? 30} min={10} max={300} slider onChange={(v) => set({ fontSize: v }, "fs")} />}
        {["particles", "waves", "sweep"].includes(e.type) && <Num label="Vitesse" value={e.speed ?? 1} min={0} max={5} step={0.1} slider onChange={(v) => set({ speed: v }, "sp")} />}
        {(e.type === "particles" || e.type === "waves") && <Num label="Quantité" value={e.count ?? 4} min={1} max={e.type === "waves" ? 8 : 250} slider onChange={(v) => set({ count: Math.round(v) }, "ct")} />}
        {e.type === "particles" && (
          <>
            <Select label="Style" value={e.particle ?? "dust"} options={[["dust", "Poussière"], ["sparks", "Étincelles"], ["confetti", "Confettis"], ["streaks", "Traînées"]]} onChange={(v) => set({ particle: v }, "pk")} />
            <Num label="Taille" value={e.size ?? 5} min={1} max={40} slider onChange={(v) => set({ size: v }, "sz")} />
          </>
        )}
      </Section>

      <Section title="Effets et filtres">
        <Num label="Lueur" value={f.glow} min={0} max={80} slider onChange={(v) => anim("glow", v)} />
        <Num label="Halo" value={e.halo} min={0} max={300} slider onChange={(v) => set({ halo: v }, "ha")} />
        <Num label="Ombre" value={e.shadow} min={0} max={80} slider onChange={(v) => set({ shadow: v }, "sh")} />
        <Num label="Flou" value={f.blur} min={0} max={60} slider onChange={(v) => anim("blur", v)} />
        <Num label="Luminosité" value={e.brightness} min={0} max={3} step={0.05} slider onChange={(v) => set({ brightness: v }, "br")} />
        <Num label="Contraste" value={e.contrast} min={0} max={3} step={0.05} slider onChange={(v) => set({ contrast: v }, "co")} />
        <Num label="Saturation" value={e.saturate} min={0} max={3} step={0.05} slider onChange={(v) => set({ saturate: v }, "sa")} />
        <Num label="Noir et blanc" value={e.grayscale} min={0} max={1} step={0.05} slider onChange={(v) => set({ grayscale: v }, "gs")} />
        <Select<MaskKind> label="Masque" value={e.mask} options={[["none", "Aucun"], ["circle", "Cercle"], ["hexagon", "Hexagone"], ["diamond", "Losange"], ["slant", "Oblique"], ["arch", "Arche"], ["fadeBottom", "Fondu bas"]]} onChange={(v) => set({ mask: v }, "mk")} />
        <Select label="Fusion" value={e.blend ?? "normal"} options={[["normal", "Normale"], ["screen", "Écran"], ["multiply", "Produit"], ["overlay", "Incrustation"]]} onChange={(v) => set({ blend: v }, "bl")} />
      </Section>

      <Section title="Durée d'affichage">
        <Num label="Début (s)" value={e.start} min={0} step={0.1} onChange={(v) => set({ start: v }, "ds")} />
        <Toggle label="Jusqu'à la fin de la scène" value={e.end == null} onChange={(v) => set({ end: v ? null : sc.duration }, "de")} />
        {e.end != null && <Num label="Fin (s)" value={e.end} min={e.start} step={0.1} onChange={(v) => set({ end: v }, "dn")} />}
      </Section>
      <Arrange />
    </div>
  );
}

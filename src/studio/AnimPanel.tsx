import { useState } from "react";
import { Trash2, Copy, Diamond, Play } from "lucide-react";
import type { AnimProp, Bezier, Clip, ClipType, Ease, El, Keyframe } from "../model/types";
import { clip, uid } from "../model/factory";
import { ease, evaluate } from "../engine/animate";
import { clock, getState, patchEls, toast, update, useScene, useStore } from "../state/store";
import { ANIM_EXAMPLES } from "./examples";
import { Btn, ColorField, IconBtn, Num, Section, Select, Toggle } from "./ui";

export const CLIP_LABEL: Record<ClipType, string> = {
  appear: "Apparition", fadeIn: "Fondu entrant", fadeOut: "Disparition", slideIn: "Glissement entrant", slideOut: "Glissement sortant",
  zoomIn: "Zoom entrant", zoomOut: "Zoom sortant", spin: "Rotation", bounce: "Rebond", shake: "Secousse", pulse: "Pulsation",
  typewriter: "Écriture progressive", scroll: "Défilement", reveal: "Révélation par masque", flash: "Flash", glitch: "Distorsion",
};
export const PROP_LABEL: Record<AnimProp, string> = {
  x: "Position X", y: "Position Y", w: "Largeur", h: "Hauteur", scale: "Échelle", rotation: "Rotation", opacity: "Opacité",
  color: "Couleur", blur: "Flou", glow: "Intensité lumineuse", visible: "Visibilité",
};
const EASES: [Ease, string][] = [["linear", "Linéaire"], ["easeIn", "Accélération"], ["easeOut", "Décélération"], ["easeInOut", "Accél. puis décél."], ["bounce", "Rebond"], ["elastic", "Élastique"], ["custom", "Personnalisée"]];

export function EaseField({ value, bezier, onChange }: { value: Ease; bezier?: Bezier; onChange: (e: Ease, b?: Bezier) => void }) {
  const b = bezier ?? [0.25, 0.1, 0.25, 1];
  const path = Array.from({ length: 41 }, (_, i) => `${(i / 40) * 100},${70 - ease(value, i / 40, b) * 50}`).join(" ");
  return (
    <div className="space-y-1">
      <Select label="Courbe" value={value} options={EASES} onChange={(e) => onChange(e, e === "custom" ? b : undefined)} />
      <svg viewBox="0 0 100 80" className="h-16 w-full rounded bg-black/40" preserveAspectRatio="none">
        <polyline points={path} fill="none" stroke="#38bdf8" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      {value === "custom" && (["X1", "Y1", "X2", "Y2"] as const).map((l, i) => (
        <Num key={l} label={l} value={b[i]} min={i % 2 ? -1 : 0} max={i % 2 ? 2 : 1} step={0.01} slider onChange={(v) => onChange("custom", b.map((x, j) => (j === i ? v : x)) as Bezier)} />
      ))}
    </div>
  );
}

export function playFrom(t: number) {
  clock.seek(t);
  clock.play();
}

export function AnimPanel({ clipId, setClipId, keySel, setKeySel }: { clipId: string | null; setClipId: (id: string | null) => void; keySel: KeySel | null; setKeySel: (k: KeySel | null) => void }) {
  const sc = useScene();
  const selection = useStore((s) => s.selection);
  const presets = useStore((s) => s.project.presets);
  const theme = useStore((s) => s.project.theme);
  const [prop, setProp] = useState<AnimProp>("x");
  const sel = sc.elements.filter((e) => selection.includes(e.id));
  if (!sel.length) return <p className="p-4 text-sm text-zinc-400">Sélectionnez un élément pour l'animer.</p>;
  const e = sel[sel.length - 1];
  const c = e.clips.find((x) => x.id === clipId);
  const each = (fn: (el: El) => Partial<El>, key?: string) => patchEls(Object.fromEntries(sel.map((x) => [x.id, fn])), key);
  const setClip = (patch: Partial<Clip>) => patchEls({ [e.id]: (el) => ({ clips: el.clips.map((x) => (x.id === clipId ? { ...x, ...patch } : x)) }) }, "clip" + clipId + Object.keys(patch));

  const add = (type: ClipType) => {
    const out = type === "fadeOut" || type === "slideOut" || type === "zoomOut";
    const dur = type === "scroll" ? 8 : type === "pulse" ? 1.2 : 0.7;
    const start = out ? Math.max(0, sc.duration - dur) : Math.round(clock.time * 10) / 10;
    const made = clip(type, start, dur, type === "pulse" ? { loop: true, ease: "easeInOut" } : type === "scroll" || type === "typewriter" ? { ease: "linear" } : {});
    each((el) => ({ clips: [...el.clips, { ...made, id: el.id === e.id ? made.id : uid() }] }));
    setClipId(made.id);
    playFrom(Math.max(0, start - 0.1));
  };

  const addKey = () => {
    const f = evaluate(e, clock.time, true, theme);
    const t = Math.round(clock.time * 20) / 20;
    const v: number | string = prop === "color" ? (e.tracks.color ? f.color : e.fill) : prop === "visible" ? (f.visible ? 1 : 0) : (f as unknown as Record<string, number>)[prop];
    patchEls({ [e.id]: (el) => ({ tracks: { ...el.tracks, [prop]: [...(el.tracks[prop] ?? []).filter((k) => Math.abs(k.t - t) > 0.04), { t, v, ease: "easeInOut" as Ease }].sort((a, b) => a.t - b.t) } }) });
    setKeySel({ prop, t });
    if (clock.design) clock.seek(t);
  };
  const keys = keySel ? e.tracks[keySel.prop] : undefined;
  const key = keys?.find((k) => Math.abs(k.t - keySel!.t) < 0.01);
  const setKey = (patch: Partial<Keyframe>) => {
    const { prop: p, t } = keySel!;
    patchEls({ [e.id]: (el) => ({ tracks: { ...el.tracks, [p]: el.tracks[p]!.map((k) => (Math.abs(k.t - t) < 0.01 ? { ...k, ...patch } : k)).sort((a, b) => a.t - b.t) } }) }, "key" + p + Object.keys(patch));
    if (patch.t != null) setKeySel({ prop: p, t: patch.t });
  };
  const removeKey = () => {
    const { prop: p, t } = keySel!;
    patchEls({ [e.id]: (el) => {
      const rest = el.tracks[p]!.filter((k) => Math.abs(k.t - t) >= 0.01);
      const tracks = { ...el.tracks, [p]: rest };
      if (!rest.length) delete tracks[p];
      return { tracks };
    } });
    setKeySel(null);
  };

  return (
    <div>
      <Section title="Exemples d'animations">
        <div className="grid grid-cols-2 gap-2">
          {ANIM_EXAMPLES.map(([label, make]) => (
            <Btn key={label} onClick={() => {
              const clips = make(sc.duration);
              each((el) => ({ clips: clips.map((x) => ({ ...x, id: el.id + x.id })) }));
              setClipId(null);
              playFrom(0);
            }}>{label}</Btn>
          ))}
        </div>
      </Section>
      <Section title="Bibliothèque d'animations">
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(CLIP_LABEL) as ClipType[]).map((t) => <Btn key={t} className="text-xs" onClick={() => add(t)}>{CLIP_LABEL[t]}</Btn>)}
        </div>
      </Section>

      {e.clips.length > 0 && (
        <Section title="Animations de l'élément">
          {e.clips.map((x) => (
            <button key={x.id} onClick={() => setClipId(x.id)} className={`flex min-h-10 w-full justify-between rounded-lg px-3 py-2 text-left text-sm ${x.id === clipId ? "bg-sky-500/25 text-sky-200" : "bg-white/5 text-zinc-300"}`}>
              <span>{CLIP_LABEL[x.type]}</span><span className="text-xs opacity-60">{x.start.toFixed(1)}s · {x.duration.toFixed(1)}s</span>
            </button>
          ))}
          {c && (
            <div className="space-y-1 rounded-lg border border-white/10 p-2">
              <Num label="Début (s)" value={c.start} min={0} step={0.1} onChange={(v) => setClip({ start: v })} />
              <Num label="Durée (s)" value={c.duration} min={0.05} max={60} step={0.05} onChange={(v) => setClip({ duration: v })} />
              <Num label="Intensité" value={c.amount} min={0} max={2} step={0.05} slider onChange={(v) => setClip({ amount: v })} />
              {["slideIn", "slideOut", "reveal", "scroll"].includes(c.type) && <Select label="Direction" value={c.dir} options={[["left", "Gauche"], ["right", "Droite"], ["up", "Haut"], ["down", "Bas"]]} onChange={(v) => setClip({ dir: v })} />}
              <Toggle label="En boucle" value={!!c.loop} onChange={(v) => setClip({ loop: v })} />
              <EaseField value={c.ease} bezier={c.bezier} onChange={(ea, b) => setClip({ ease: ea, bezier: b })} />
              <div className="grid grid-cols-3 gap-1">
                <Btn onClick={() => playFrom(Math.max(0, c.start - 0.2))}><Play size={14} />Tester</Btn>
                <Btn onClick={() => patchEls({ [e.id]: (el) => ({ clips: [...el.clips, { ...c, id: uid(), start: c.start + c.duration }] }) })}><Copy size={14} />Copier</Btn>
                <Btn danger onClick={() => { patchEls({ [e.id]: (el) => ({ clips: el.clips.filter((x) => x.id !== c.id) }) }); setClipId(null); }}><Trash2 size={14} />Suppr.</Btn>
              </div>
            </div>
          )}
        </Section>
      )}

      <Section title="Points clés">
        <p className="text-[11px] text-zinc-500">Placez la tête de lecture, ajoutez un point, déplacez-la, puis modifiez l'élément : le point suivant est créé automatiquement.</p>
        <Select label="Propriété" value={prop} options={Object.entries(PROP_LABEL) as [AnimProp, string][]} onChange={setProp} />
        <Btn className="w-full" onClick={addKey}><Diamond size={14} />Ajouter un point à {clock.time.toFixed(2)} s</Btn>
        {(Object.keys(e.tracks) as AnimProp[]).map((p) => (
          <div key={p} className="flex flex-wrap items-center gap-1 text-xs text-zinc-400">
            <span className="w-full">{PROP_LABEL[p]}</span>
            {e.tracks[p]!.map((k) => (
              <button key={k.t} onClick={() => { setKeySel({ prop: p, t: k.t }); clock.seek(k.t); }} className={`min-h-8 rounded px-2 ${keySel?.prop === p && keySel.t === k.t ? "bg-sky-500 text-slate-950" : "bg-white/10"}`}>◆ {k.t.toFixed(2)}s</button>
            ))}
          </div>
        ))}
        {key && (
          <div className="space-y-1 rounded-lg border border-white/10 p-2">
            <Num label="Instant (s)" value={key.t} min={0} step={0.05} onChange={(v) => setKey({ t: v })} />
            {keySel!.prop === "color"
              ? <ColorField label="Couleur" value={String(key.v)} onChange={(v) => setKey({ v })} allowNone={false} />
              : <Num label={keySel!.prop === "visible" ? "Visible (0/1)" : "Valeur"} value={Number(key.v)} step={["opacity", "scale"].includes(keySel!.prop) ? 0.05 : 1} onChange={(v) => setKey({ v })} />}
            <EaseField value={key.ease} bezier={key.bezier} onChange={(ea, b) => setKey({ ease: ea, bezier: b })} />
            <Btn danger className="w-full" onClick={removeKey}><Trash2 size={14} />Supprimer ce point</Btn>
          </div>
        )}
      </Section>

      <Section title="Mes animations">
        <Btn className="w-full" onClick={() => {
          if (!e.clips.length && !Object.keys(e.tracks).length) return toast("Cet élément n'a pas d'animation.");
          const name = prompt("Nom de l'animation", "Mon animation");
          if (name) update((p) => ({ ...p, presets: [...p.presets, { id: uid(), name, clips: structuredClone(e.clips), tracks: structuredClone(e.tracks) }] }));
        }}>Enregistrer l'animation de l'élément</Btn>
        {presets.map((pr) => (
          <div key={pr.id} className="flex gap-1">
            <Btn className="min-w-0 flex-1" onClick={() => {
              const src = getState().project.presets.find((x) => x.id === pr.id)!;
              each(() => ({ clips: src.clips.map((x) => ({ ...x, id: uid() })), tracks: structuredClone(src.tracks) }));
              playFrom(0);
            }}>Appliquer « {pr.name} »</Btn>
            <IconBtn label="Retirer" onClick={() => update((p) => ({ ...p, presets: p.presets.filter((x) => x.id !== pr.id) }))}><Trash2 size={16} /></IconBtn>
          </div>
        ))}
        <Btn danger className="w-full" onClick={() => each(() => ({ clips: [], tracks: {} }))}>Effacer toutes les animations</Btn>
      </Section>
    </div>
  );
}

export interface KeySel { prop: AnimProp; t: number }

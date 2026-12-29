import { useState } from "react";
import { Plus, Copy, Pencil, Trash2, ArrowLeft, ArrowRight, Shuffle, Import, Lock } from "lucide-react";
import type { Scene, SceneKey, Transition, TransitionType } from "../model/types";
import { SCENE_DEFS, TRANSITION_LEVELS, makeScene, uid } from "../model/factory";
import { cloneEls, getState, goScene, scene, setElements, toast, update, updateScene, useScene, useStore } from "../state/store";
import { Btn, IconBtn, Modal, Num, Select } from "./ui";
import { EaseField } from "./AnimPanel";
import { Player } from "../render/Player";
import type { LiveData } from "../live/data";

const TRANSITIONS: [TransitionType, string][] = [["cut", "Coupe nette"], ["fade", "Fondu"], ["slide", "Glissement"], ["zoom", "Zoom"], ["mask", "Révélation par masque"], ["wipe", "Balayage"], ["flash", "Flash"], ["light", "Transition lumineuse"], ["particles", "Particules"], ["panels", "Déplacement de panneaux"], ["morph", "Transformation graphique"]];

function TransitionEditor({ data, onClose }: { data: LiveData; onClose: () => void }) {
  const sc = useScene();
  const project = useStore((s) => s.project);
  const idx = project.scenes.findIndex((s) => s.id === sc.id);
  const prev = project.scenes[idx > 0 ? idx - 1 : project.scenes.length - 1];
  const [show, setShow] = useState({ id: sc.id, run: 0 });
  const t = sc.transition;
  const set = (p: Partial<Transition>) => updateScene(sc.id, { transition: { ...t, ...p } }, "tr" + Object.keys(p));
  const test = () => {
    setShow({ id: prev.id, run: show.run + 1 });
    setTimeout(() => setShow({ id: sc.id, run: show.run + 2 }), 700);
  };
  return (
    <Modal title={`Transition vers « ${sc.name} »`} onClose={onClose}>
      <div className="aspect-video overflow-hidden rounded-lg"><Player project={project} sceneId={show.id} run={show.run} data={data} muted /></div>
      <Btn primary className="w-full" onClick={test}>Tester la transition</Btn>
      <div className="grid grid-cols-3 gap-1">
        {TRANSITION_LEVELS.map((l) => <Btn key={l.id} className="text-xs" onClick={() => set(l.t)}>{l.label}</Btn>)}
      </div>
      <Select label="Type" value={t.type} options={TRANSITIONS} onChange={(v) => set({ type: v })} />
      <Num label="Durée (s)" value={t.duration} min={0.1} max={3} step={0.05} slider onChange={(v) => set({ duration: v })} />
      <Num label="Vitesse ×" value={t.speed} min={0.25} max={3} step={0.05} slider onChange={(v) => set({ speed: v })} />
      <Num label="Intensité" value={t.intensity} min={0.1} max={2} step={0.05} slider onChange={(v) => set({ intensity: v })} />
      <Select label="Direction" value={t.direction} options={[["left", "Vers la gauche"], ["right", "Vers la droite"], ["up", "Vers le haut"], ["down", "Vers le bas"]]} onChange={(v) => set({ direction: v })} />
      <EaseField value={t.ease} bezier={t.bezier} onChange={(ease, bezier) => set({ ease, bezier })} />
      {t.duration / t.speed > 1.5 && <p className="text-amber-300">Au-delà de 1,5 s, la transition risque de ralentir le live.</p>}
    </Modal>
  );
}

export function SceneStrip({ data }: { data: LiveData }) {
  const scenes = useStore((s) => s.project.scenes);
  const sceneId = useStore((s) => s.sceneId);
  const [modal, setModal] = useState<"" | "new" | "transition" | "import">("");
  const idx = scenes.findIndex((s) => s.id === sceneId);
  const current = scenes[idx] as Scene | undefined;

  const insert = (s: Scene) => {
    const at = getState().project.scenes.findIndex((x) => x.id === scene().id);
    update((p) => ({ ...p, scenes: [...p.scenes.slice(0, at + 1), s, ...p.scenes.slice(at + 1)] }));
    goScene(s.id);
    setModal("");
  };
  const shift = (d: number) => update((p) => {
    const j = idx + d;
    if (j < 0 || j >= p.scenes.length) return p;
    const a = [...p.scenes];
    [a[idx], a[j]] = [a[j], a[idx]];
    return { ...p, scenes: a };
  });

  return (
    <div className="flex items-center border-t border-white/10 bg-zinc-950">
      <div className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto p-1.5">
        {scenes.map((s, i) => (
          <button key={s.id} onClick={() => goScene(s.id)} className={`ui-btn min-h-10 shrink-0 rounded-lg border px-3 text-left text-xs ${s.id === sceneId ? "border-sky-400 bg-sky-500/20 text-sky-100" : "border-white/10 bg-white/5 text-zinc-400"}`}>
            <span className="mr-1.5 opacity-50">{i + 1}</span>{s.name}
          </button>
        ))}
        <IconBtn label="Nouvelle scène" onClick={() => setModal("new")}><Plus size={18} /></IconBtn>
      </div>
      <div className="no-scrollbar flex max-w-[55%] overflow-x-auto border-l border-white/10">
        <IconBtn label="Transition" onClick={() => setModal("transition")}><Shuffle size={17} /></IconBtn>
        <IconBtn label="Renommer" onClick={() => { const n = prompt("Nom de la scène", current?.name); if (n?.trim()) updateScene(sceneId, { name: n.trim() }); }}><Pencil size={16} /></IconBtn>
        <IconBtn label="Dupliquer la scène" onClick={() => current && insert({ ...structuredClone(current), id: uid(), key: undefined, name: current.name + " (copie)", elements: cloneEls(current.elements, 0, true) })}><Copy size={16} /></IconBtn>
        <IconBtn label="Réutiliser des éléments" onClick={() => setModal("import")}><Import size={17} /></IconBtn>
        <IconBtn label="Déplacer à gauche" disabled={idx <= 0} onClick={() => shift(-1)}><ArrowLeft size={16} /></IconBtn>
        <IconBtn label="Déplacer à droite" disabled={idx >= scenes.length - 1} onClick={() => shift(1)}><ArrowRight size={16} /></IconBtn>
        <IconBtn label={current?.key ? "Scène obligatoire" : "Supprimer la scène"} onClick={() => {
          if (!current) return;
          if (current.key) return toast("Cette scène est obligatoire et ne peut pas être supprimée.");
          if (!confirm(`Supprimer la scène « ${current.name} » ?`)) return;
          goScene(scenes[idx ? idx - 1 : 1].id);
          update((p) => ({ ...p, scenes: p.scenes.filter((s) => s.id !== current.id) }));
        }}>{current?.key ? <Lock size={15} className="text-zinc-600" /> : <Trash2 size={16} />}</IconBtn>
      </div>

      {modal === "new" && (
        <Modal title="Nouvelle scène — modèle" onClose={() => setModal("")}>
          <Btn className="w-full" onClick={() => insert(makeScene("empty"))}>Vide (décor et logo partagés)</Btn>
          {SCENE_DEFS.map((d) => <Btn key={d.key} className="w-full" onClick={() => insert(makeScene(d.key as SceneKey, d.name + " (variante)"))}>{d.name}</Btn>)}
        </Modal>
      )}
      {modal === "import" && (
        <Modal title="Réutiliser une autre scène" onClose={() => setModal("")}>
          <p>Ajoute une copie des éléments non partagés de la scène choisie.</p>
          {scenes.filter((s) => s.id !== sceneId).map((s) => (
            <Btn key={s.id} className="w-full" onClick={() => {
              const list = cloneEls(s.elements.filter((e) => !e.sharedId), 0);
              setElements((els) => [...els, ...list]);
              setModal("");
              toast(`${list.length} élément(s) ajouté(s).`);
            }}>{s.name}</Btn>
          ))}
        </Modal>
      )}
      {modal === "transition" && <TransitionEditor data={data} onClose={() => setModal("")} />}
    </div>
  );
}

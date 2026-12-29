import { useEffect, useState } from "react";
import type { Project } from "../model/types";
import { uid } from "../model/factory";
import { loadFonts } from "../state/assets";
import { kvGet, kvSet } from "../state/idb";
import { replaceProject } from "../state/publish";
import { getState, goScene, toast, update } from "../state/store";
import { duelExample } from "./examples";
import { Btn } from "./ui";
import { Recorder } from "./Recorder";

type Shelf = Record<string, Project>;
const KEY = "projects";

export function MyProjects({ onClose }: { onClose: () => void }) {
  const [shelf, setShelf] = useState<Shelf>({});
  const [record, setRecord] = useState(false);
  useEffect(() => { kvGet<Shelf>(KEY).then((s) => setShelf(s ?? {})); }, []);
  const write = async (next: Shelf) => { await kvSet(KEY, next); setShelf(next); };
  const keep = () => { const p = getState().project; return write({ ...shelf, [p.id]: p }); };
  return (
    <section className="grid gap-2 rounded-lg border border-white/10 p-3">
      <h3 className="text-xs font-semibold text-zinc-500 uppercase">Mes projets (un par page)</h3>
      {Object.values(shelf).map((p) => (
        <div key={p.id} className="flex items-center gap-2 text-xs">
          <span className="min-w-0 flex-1 truncate">{p.name}</span>
          <Btn onClick={async () => { await keep(); replaceProject(p); await loadFonts(p); onClose(); }}>Ouvrir</Btn>
          <Btn danger onClick={() => { if (confirm(`Retirer « ${p.name} » de la liste ?`)) { const { [p.id]: _, ...rest } = shelf; write(rest); } }}>Retirer</Btn>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={async () => { await keep(); toast("Projet rangé dans Mes projets."); }}>Ranger ce projet</Btn>
        <Btn onClick={async () => {
          await keep();
          const p = getState().project;
          const copy = { ...structuredClone(p), id: uid(), name: p.name + " (copie)" };
          await write({ ...shelf, [p.id]: p, [copy.id]: copy });
        }}>Ranger une copie</Btn>
      </div>
      <Btn onClick={() => {
        const scene = duelExample();
        update((p) => ({ ...p, scenes: [...p.scenes, scene] }), "example");
        goScene(scene.id);
        onClose();
      }}>Ajouter la scène exemple (duel animé)</Btn>
      <Btn onClick={() => setRecord(true)}>Exporter en vidéo</Btn>
      {record && <Recorder onClose={() => setRecord(false)} />}
    </section>
  );
}

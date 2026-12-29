import { useState } from "react";
import { Play, Square, Trash2 } from "lucide-react";
import type { AudioEvent, AudioTrack } from "../model/types";
import { uid } from "../model/factory";
import { toast, update, useScene, useStore } from "../state/store";
import { addAsset } from "../state/assets";
import { decode, fireEvent, stopAudio, synth } from "../engine/audio";
import { Btn, FileButton, IconBtn, Num, Section, Select, Toggle } from "./ui";

const EVENTS: [AudioEvent, string][] = [["none", "Aucun (synchro scène)"], ["artist", "Apparition d'un artiste"], ["voteStart", "Début du vote"], ["voteEnd", "Fin du vote"], ["tie", "Égalité"], ["victory", "Victoire"], ["ranking", "Classement"], ["top5", "TOP 5"]];

async function addTrack(blob: Blob, name: string, sceneId: string) {
  try {
    const assetId = await addAsset(blob);
    const buf = await decode(assetId);
    const t: AudioTrack = { id: uid(), name: name.slice(0, 40), assetId, length: buf.duration, volume: 0.8, trimStart: 0, trimEnd: buf.duration, fadeIn: 0, fadeOut: 0.2, sceneId, at: 0, event: "none" };
    update((p) => ({ ...p, audio: [...p.audio, t] }));
  } catch {
    toast("Format audio non pris en charge.");
  }
}

export function AudioPanel() {
  const audio = useStore((s) => s.project.audio);
  const scenes = useStore((s) => s.project.scenes);
  const sc = useScene();
  const [ok, setOk] = useState(false);
  const set = (id: string, p: Partial<AudioTrack>) => update((pr) => ({ ...pr, audio: pr.audio.map((a) => (a.id === id ? { ...a, ...p } : a)) }), "au" + id + Object.keys(p));

  return (
    <div>
      <Section title="Ajouter un son">
        <Toggle label="J'ai les droits sur ce fichier" value={ok} onChange={setOk} />
        {ok
          ? <FileButton accept="audio/*" className="w-full" onFile={(f) => addTrack(f, f.name.replace(/\.\w+$/, ""), sc.id)}>Importer un fichier audio</FileButton>
          : <Btn disabled className="w-full">Importer un fichier audio</Btn>}
        <p className="text-[11px] text-zinc-500">Sons originaux synthétisés, libres de droits :</p>
        <div className="grid grid-cols-3 gap-1">
          {([["impact", "Impact"], ["rise", "Montée"], ["chime", "Carillon"]] as const).map(([k, l]) => <Btn key={k} onClick={() => addTrack(synth(k), l, sc.id)}>{l}</Btn>)}
        </div>
      </Section>
      {!audio.length && <p className="p-4 text-sm text-zinc-500">Aucune piste.</p>}
      {audio.map((t) => (
        <Section key={t.id} title={`${t.name} — ${t.length.toFixed(1)} s`}>
          <div className="flex gap-1">
            <input className="ui-input min-w-0 flex-1" aria-label="Nom de la piste" value={t.name} onChange={(e) => set(t.id, { name: e.target.value })} />
            <IconBtn label="Écouter" onClick={() => { stopAudio(); fireEvent([{ ...t, event: "artist" }], "artist"); }}><Play size={16} /></IconBtn>
            <IconBtn label="Stop" onClick={stopAudio}><Square size={14} /></IconBtn>
            <IconBtn label="Supprimer la piste" onClick={() => { stopAudio(); update((p) => ({ ...p, audio: p.audio.filter((a) => a.id !== t.id) })); }}><Trash2 size={16} /></IconBtn>
          </div>
          <Num label="Volume" value={t.volume} min={0} max={1} step={0.01} slider onChange={(v) => set(t.id, { volume: v })} />
          <Num label="Début (s)" value={t.trimStart} min={0} max={t.length} step={0.1} onChange={(v) => set(t.id, { trimStart: v })} />
          <Num label="Fin (s)" value={t.trimEnd} min={0} max={t.length} step={0.1} onChange={(v) => set(t.id, { trimEnd: v })} />
          <Num label="Fondu entrée" value={t.fadeIn} min={0} max={10} step={0.1} slider onChange={(v) => set(t.id, { fadeIn: v })} />
          <Num label="Fondu sortie" value={t.fadeOut} min={0} max={10} step={0.1} slider onChange={(v) => set(t.id, { fadeOut: v })} />
          <Select label="Événement" value={t.event} options={EVENTS} onChange={(v) => set(t.id, { event: v })} />
          {t.event === "none" && (
            <>
              <Select label="Scène" value={t.sceneId ?? ""} options={[["", "Aucune"], ...scenes.map((s) => [s.id, s.name] as const)]} onChange={(v) => set(t.id, { sceneId: v || null })} />
              <Num label="Départ à (s)" value={t.at} min={0} step={0.1} onChange={(v) => set(t.id, { at: v })} />
            </>
          )}
        </Section>
      ))}
    </div>
  );
}

import { useEffect, useState } from "react";
import { X, ChevronLeft, ChevronRight, RotateCcw, Play, Pause, Vote } from "lucide-react";
import type { AudioEvent } from "../model/types";
import { demoData, detectEvents, type LiveData } from "../live/data";
import { fireEvent, stopAudio } from "../engine/audio";
import { Player } from "../render/Player";
import { getState } from "../state/store";
import { markPreviewed } from "../state/publish";
import { Btn, IconBtn } from "./ui";

/** Aperçu plein écran et simulation : uniquement des données fictives, aucune émission vers le direct. */
export function Preview({ simulate, onClose }: { simulate: boolean; onClose: () => void }) {
  const [project] = useState(() => getState().project);
  const [index, setIndex] = useState(() => simulate ? 0 : Math.max(0, getState().project.scenes.findIndex((s) => s.id === getState().sceneId)));
  const [run, setRun] = useState(0);
  const [auto, setAuto] = useState(simulate);
  const [data, setData] = useState<LiveData>(demoData);
  const [bar, setBar] = useState(true);
  const sc = project.scenes[index];

  const mutate = (fn: (d: LiveData) => LiveData) => setData((d) => {
    const n = fn(d);
    detectEvents(d, n).forEach((e: AudioEvent) => fireEvent(project.audio, e));
    return n;
  });

  useEffect(() => {
    markPreviewed();
    return () => stopAudio();
  }, []);

  useEffect(() => {
    if (!simulate || !auto) return;
    const t = setTimeout(() => {
      if (index < project.scenes.length - 1) setIndex(index + 1);
      else setAuto(false);
    }, sc.duration * 1000);
    return () => clearTimeout(t);
  }, [simulate, auto, index, run, sc, project]);

  useEffect(() => {
    if (!simulate) return;
    if (sc.key === "vote") mutate((d) => ({ ...d, voteOpen: true, timer: Math.round(sc.duration), winner: { ...d.winner, name: "" } }));
    if (sc.key === "winner") mutate((d) => {
      const tie = d.artistA.votes === d.artistB.votes;
      const w = d.artistA.votes >= d.artistB.votes ? d.artistA : d.artistB;
      return { ...d, voteOpen: false, winner: tie ? { name: "Égalité", portrait: "", percent: 50, label: "ÉGALITÉ" } : { name: w.name, portrait: w.portrait, percent: w.percent, label: "VICTOIRE" } };
    });
  }, [index, simulate]);

  useEffect(() => {
    if (!simulate || sc.key !== "vote") return;
    const t = setInterval(() => mutate((d) => {
      if (d.timer <= 0) return { ...d, voteOpen: false };
      const a = d.artistA.votes + Math.floor(Math.random() * 30), b = d.artistB.votes + Math.floor(Math.random() * 28);
      const pa = Math.round((a / (a + b)) * 100);
      return { ...d, timer: d.timer - 1, totalVotes: a + b, artistA: { ...d.artistA, votes: a, percent: pa }, artistB: { ...d.artistB, votes: b, percent: 100 - pa }, chat: [...d.chat.slice(-10), { user: "bot_démo", text: a > b ? "Allez Kairos !" : "Nova B remonte !" }] };
    }), 1000);
    return () => clearInterval(t);
  }, [simulate, sc]);

  const go = (i: number) => { setIndex((i + project.scenes.length) % project.scenes.length); setRun((r) => r + 1); };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="relative min-h-0 flex-1" onClick={() => setBar((b) => !b)}>
        <Player project={project} sceneId={sc.id} run={run} data={data} />
        <span className="pointer-events-none absolute top-2 right-2 rounded bg-amber-400 px-2 py-1 text-[11px] font-bold text-black">{simulate ? "SIMULATION" : "APERÇU"} · DONNÉES FICTIVES</span>
      </div>
      {bar && (
        <div className="border-t border-white/10 bg-zinc-950">
          <div className="no-scrollbar flex gap-1 overflow-x-auto p-1.5">
            {project.scenes.map((s, i) => <Btn key={s.id} className="shrink-0 text-xs" primary={i === index} onClick={() => go(i)}>{s.name}</Btn>)}
          </div>
          <div className="flex items-center justify-center gap-1">
            <IconBtn label="Scène précédente" onClick={() => go(index - 1)}><ChevronLeft /></IconBtn>
            <IconBtn label="Rejouer" onClick={() => setRun(run + 1)}><RotateCcw size={18} /></IconBtn>
            {simulate && <IconBtn label={auto ? "Pause" : "Enchaînement automatique"} onClick={() => setAuto(!auto)}>{auto ? <Pause /> : <Play />}</IconBtn>}
            <IconBtn label="Scène suivante" onClick={() => go(index + 1)}><ChevronRight /></IconBtn>
            {simulate && <IconBtn label="Égalité" showLabel onClick={() => mutate((d) => ({ ...d, artistA: { ...d.artistA, votes: 600, percent: 50 }, artistB: { ...d.artistB, votes: 600, percent: 50 }, totalVotes: 1200 }))}><Vote size={18} /></IconBtn>}
            <IconBtn label="Quitter" showLabel onClick={onClose}><X size={20} /></IconBtn>
          </div>
        </div>
      )}
    </div>
  );
}

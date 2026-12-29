import { useEffect, useState } from "react";
import { MousePointer2, Hand, Type, ImagePlus, Shapes, Frame, VenetianMask, Sparkles, Clapperboard, AlignCenter, Copy, Trash2, Undo2, Redo2, CopyCheck, Plus, SlidersHorizontal, Layers as LayersIcon, Palette, Music, Play, Monitor, Radio, FolderCog, Send, Maximize2, PanelRightClose, Check, Loader2, AlertTriangle } from "lucide-react";
import { Canvas, type Tool } from "./Canvas";
import { Inspector } from "./Inspector";
import { Layers } from "./Layers";
import { AddPanel, type AddCategory } from "./AddPanel";
import { AnimPanel, type KeySel } from "./AnimPanel";
import { Timeline, togglePlay } from "./Timeline";
import { SceneStrip } from "./SceneStrip";
import { ThemePanel } from "./ThemePanel";
import { AudioPanel } from "./AudioPanel";
import { Preview } from "./Preview";
import { ProjectMenu, PublishDialog, publishStatus } from "./ProjectMenu";
import { IconBtn } from "./ui";
import { broadcast, connectBridge, demoData, emptyData, mergeData } from "../live/data";
import { animatedPatch, clock, deleteSelection, duplicateSelection, patchEls, redo, saveNow, select, selected, undo, useStore } from "../state/store";
import { promotePending } from "../state/publish";
import type { El } from "../model/types";
import { cn } from "../utils/cn";

type Panel = "add" | "props" | "layers" | "anim" | "theme" | "audio";
const TABS = [["add", "Ajouter", Plus], ["props", "Propriétés", SlidersHorizontal], ["layers", "Calques", LayersIcon], ["anim", "Animer", Clapperboard], ["theme", "Style", Palette], ["audio", "Audio", Music]] as const;

function useMedia(q: string) {
  const [m, set] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const x = matchMedia(q);
    const f = () => set(x.matches);
    x.addEventListener("change", f);
    return () => x.removeEventListener("change", f);
  }, [q]);
  return m;
}

export function Studio() {
  const wide = useMedia("(min-width: 900px), (orientation: landscape) and (min-width: 640px)");
  const tall = useMedia("(min-height: 560px)");
  const [panel, setPanel] = useState<Panel | null>(wide ? "props" : null);
  const [category, setCategory] = useState<AddCategory>("all");
  const [tool, setTool] = useState<Tool>("select");
  const [multi, setMulti] = useState(false);
  const [timelineSize, setTimelineSize] = useState(tall && wide ? 1 : 0);
  const [clipId, setClipId] = useState<string | null>(null);
  const [keySel, setKeySel] = useState<KeySel | null>(null);
  const [preview, setPreview] = useState<"" | "full" | "sim">("");
  const [dialog, setDialog] = useState<"" | "project" | "publish">("");
  const [useDemo, setUseDemo] = useState(true);
  const [demo] = useState(demoData);
  const [live, setLive] = useState(emptyData);
  const [linked, setLinked] = useState(false);

  const save = useStore((s) => s.save);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const hasSel = useStore((s) => s.selection.length > 0);
  const status = publishStatus(useStore((s) => s.project.rev), useStore((s) => s.previewedRev), useStore((s) => s.published));
  const pending = useStore((s) => s.pending);
  const toastMsg = useStore((s) => s.toast);
  const data = useDemo ? demo : live;

  // Les données réelles arrivent dans leur propre état, jamais mélangées à la démo.
  useEffect(() => {
    const off = connectBridge((m) => {
      if (m.type === "rapsound:data") {
        setLinked(true);
        setLive((d) => mergeData(d, m.payload));
        if (m.payload.live === false) promotePending();
      }
    });
    broadcast({ type: "rapsound:hello" });
    return off;
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (mod && k === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (mod && k === "y") { e.preventDefault(); redo(); }
      else if (mod && k === "d") { e.preventDefault(); duplicateSelection(); }
      else if (mod && k === "s") { e.preventDefault(); saveNow(); }
      else if (e.key === "Delete" || e.key === "Backspace") deleteSelection();
      else if (e.key === "Escape") select([]);
      else if (e.key === " ") { e.preventDefault(); togglePlay(); }
      else if (e.key.startsWith("Arrow") && selected().length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        patchEls(Object.fromEntries(selected().filter((x) => !x.locked).map((x) => [x.id, (el: El) => animatedPatch(el, { x: el.x + dx, y: el.y + dy })])), "nudge");
      }
    };
    const leave = (e: BeforeUnloadEvent) => { if (save !== "saved") { saveNow(); e.preventDefault(); } };
    const hide = () => document.visibilityState === "hidden" && saveNow();
    window.addEventListener("keydown", key);
    window.addEventListener("beforeunload", leave);
    document.addEventListener("visibilitychange", hide);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("beforeunload", leave); document.removeEventListener("visibilitychange", hide); };
  }, [save]);

  const open = (p: Panel, cat?: AddCategory) => { if (cat) setCategory(cat); setPanel(p); setTool("select"); };
  const toggle = (p: Panel) => setPanel(panel === p && !wide ? null : p);
  const addIs = (c: AddCategory) => panel === "add" && category === c;

  const tools = (
    <nav className={cn("no-scrollbar flex shrink-0 gap-0.5 bg-zinc-950 p-1", wide ? "w-14 flex-col overflow-y-auto border-r border-white/10" : "overflow-x-auto border-t border-white/10")}>
      <IconBtn showLabel={!wide} label="Sélection" active={tool === "select" && !multi} onClick={() => { setTool("select"); setMulti(false); }}><MousePointer2 size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Multiple" active={multi} onClick={() => { setMulti(!multi); setTool("select"); }}><CopyCheck size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Déplacer vue" active={tool === "pan"} onClick={() => setTool(tool === "pan" ? "select" : "pan")}><Hand size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Texte" active={addIs("text")} onClick={() => open("add", "text")}><Type size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Image" active={addIs("image")} onClick={() => open("add", "image")}><ImagePlus size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Formes" active={addIs("shapes")} onClick={() => open("add", "shapes")}><Shapes size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Cadres" active={addIs("frames")} onClick={() => open("add", "frames")}><Frame size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Masques" active={addIs("masks")} onClick={() => open("add", "masks")}><VenetianMask size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Effets" active={addIs("effects")} onClick={() => open("add", "effects")}><Sparkles size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Animations" active={panel === "anim"} onClick={() => open("anim")}><Clapperboard size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Alignement" onClick={() => open("layers")}><AlignCenter size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Dupliquer" disabled={!hasSel} onClick={duplicateSelection}><Copy size={19} /></IconBtn>
      <IconBtn showLabel={!wide} label="Supprimer" disabled={!hasSel} onClick={deleteSelection}><Trash2 size={19} /></IconBtn>
    </nav>
  );

  const panelBody = panel && (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {panel === "add" && <AddPanel category={category} setCategory={setCategory} />}
      {panel === "props" && <ClockAware><Inspector /></ClockAware>}
      {panel === "layers" && <Layers multi={multi} />}
      {panel === "anim" && <ClockAware><AnimPanel clipId={clipId} setClipId={setClipId} keySel={keySel} setKeySel={setKeySel} /></ClockAware>}
      {panel === "theme" && <ThemePanel />}
      {panel === "audio" && <AudioPanel />}
    </div>
  );
  const tabs = (
    <div className="flex shrink-0 border-b border-white/10 bg-zinc-950">
      {TABS.map(([id, label, I]) => (
        <button key={id} onClick={() => toggle(id)} className={cn("ui-btn flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 border-b-2 text-[10px]", panel === id ? "border-sky-400 text-sky-300" : "border-transparent text-zinc-400")}>
          <I size={17} />{label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <header className="flex shrink-0 items-center gap-0.5 border-b border-white/10 px-1 max-sm:[&>button]:min-w-9 max-sm:[&>button]:px-1">
        <IconBtn label="Projet et versions" onClick={() => setDialog("project")}><FolderCog size={19} /></IconBtn>
        <div className="mr-auto min-w-0">
          <div className="hidden truncate text-xs font-semibold tracking-wide sm:block">RapSound · MODE STUDIO</div>
          <div className="flex items-center gap-1.5">
            <span className={cn("rounded px-1.5 text-[10px] font-semibold", status.cls)}>{status.label}{pending && " · différé"}</span>
            <span title={save === "saved" ? "Sauvegardé" : save === "error" ? "Erreur de sauvegarde" : "Sauvegarde…"}>
              {save === "saved" ? <Check size={13} className="text-emerald-400" /> : save === "error" ? <AlertTriangle size={13} className="text-rose-400" /> : <Loader2 size={13} className="animate-spin text-zinc-400" />}
            </span>
          </div>
        </div>
        <IconBtn label="Annuler" disabled={!canUndo} onClick={undo}><Undo2 size={19} /></IconBtn>
        <IconBtn label="Rétablir" disabled={!canRedo} onClick={redo}><Redo2 size={19} /></IconBtn>
        <button title={linked ? "LIVE CONTROL connecté" : "Aucune donnée reçue de LIVE CONTROL"} onClick={() => setUseDemo(!useDemo)} className={cn("ui-btn flex min-h-9 items-center gap-1 rounded-full border px-2 text-[10px] font-bold", useDemo ? "border-amber-400/40 text-amber-300" : linked ? "border-emerald-400/50 text-emerald-300" : "border-white/20 text-zinc-400")}>
          <Radio size={13} /><span className="max-[420px]:sr-only">{useDemo ? "DÉMO" : "DIRECT"}</span>
        </button>
        <IconBtn label="Aperçu plein écran" onClick={() => { clock.stop(); setPreview("full"); }}><Monitor size={19} /></IconBtn>
        <IconBtn label="Simulation complète" onClick={() => { clock.stop(); setPreview("sim"); }}><Play size={19} /></IconBtn>
        <IconBtn label="Mode plein écran" className="hidden sm:flex" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Maximize2 size={17} /></IconBtn>
        <button onClick={() => setDialog("publish")} className="ui-btn ml-1 flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-sky-500 !px-3 text-xs font-bold text-slate-950"><Send size={15} /><span className="hidden sm:inline">Publier</span></button>
      </header>

      <div className="flex min-h-0 flex-1">
        {wide && tools}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Canvas data={data} tool={tool} multi={multi} onEditText={() => setPanel("props")} />
        </main>
        {wide && (panel ? (
          <aside className="flex w-[300px] shrink-0 flex-col border-l border-white/10 bg-zinc-900 lg:w-[340px]">
            <div className="flex">
              <div className="min-w-0 flex-1">{tabs}</div>
              <IconBtn label="Replier le panneau" className="min-w-8 border-b border-white/10 px-0" onClick={() => setPanel(null)}><PanelRightClose size={16} /></IconBtn>
            </div>
            {panelBody}
          </aside>
        ) : (
          <aside className="flex w-14 shrink-0 flex-col border-l border-white/10">
            {TABS.map(([id, label, I]) => <IconBtn key={id} label={label} onClick={() => setPanel(id)}><I size={18} /></IconBtn>)}
          </aside>
        ))}
      </div>

      {!wide && (
        <div className={cn("flex shrink-0 flex-col border-t border-white/10 bg-zinc-900", panel && "h-[42dvh]")}>
          {tabs}
          {panelBody}
        </div>
      )}
      {!(panel && !wide) && <Timeline size={timelineSize} setSize={setTimelineSize} clipId={clipId} setClipId={(c) => { setClipId(c); if (c && wide) setPanel("anim"); }} keySel={keySel} setKeySel={setKeySel} />}
      {!(panel && !wide) && <SceneStrip data={data} />}
      {!wide && tools}

      {preview && <Preview simulate={preview === "sim"} onClose={() => setPreview("")} />}
      {dialog === "project" && <ProjectMenu onClose={() => setDialog("")} />}
      {dialog === "publish" && <PublishDialog live={live.live} onClose={() => setDialog("")} onPreview={() => setPreview("full")} />}
      {toastMsg && <div role="status" className="ui-pop pointer-events-none fixed top-14 left-1/2 z-[60] w-max max-w-[92vw] -translate-x-1/2 rounded-lg bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 shadow-xl">{toastMsg}</div>}
    </div>
  );
}

/** Rafraîchit le panneau quand la lecture s'arrête ou que l'on se déplace à l'arrêt (pas à chaque image). */
function ClockAware({ children }: { children: React.ReactElement }) {
  const [, set] = useState(0);
  useEffect(() => clock.subscribe(() => { if (!clock.playing) set((v) => v + 1); }), []);
  return <children.type {...(children.props as object)} />;
}

import { memo, useEffect, useRef, useState, type PointerEvent as PE } from "react";
import { Play, Pause, Square, SkipBack, ZoomIn, ZoomOut, ChevronUp, ChevronDown, Copy, Trash2, Volume2 } from "lucide-react";
import type { AnimProp, AudioTrack, El, Scene } from "../model/types";
import { uid } from "../model/factory";
import { begin, clock, commit, getState, patchEls, scene, select, update, updateScene, useScene, useStore } from "../state/store";
import { playScene, stopAudio } from "../engine/audio";
import { cn } from "../utils/cn";
import { CLIP_LABEL, type KeySel } from "./AnimPanel";
import { IconBtn } from "./ui";

const LABEL = 116;
type DragFn = (dt: number) => void;

interface TrackProps { el: El; pps: number; duration: number; active: boolean; clipId: string | null; keySel: KeySel | null; onDrag: (e: PE, fn: DragFn) => void; pickClip: (el: string, id: string) => void; pickKey: (el: string, k: KeySel) => void }

const Track = memo(function Track({ el, pps, duration, active, clipId, keySel, onDrag, pickClip, pickKey }: TrackProps) {
  const end = el.end ?? duration;
  const snap = (v: number) => Math.max(0, Math.round(v * 20) / 20);
  const patch = (p: (e: El) => Partial<El>) => patchEls({ [el.id]: p });
  return (
    <div className={cn("flex h-8 border-b border-white/5", active && "bg-sky-500/10")}>
      <button className="sticky left-0 z-20 shrink-0 truncate border-r border-white/10 bg-zinc-900 px-2 text-left text-[11px] text-zinc-300" style={{ width: LABEL }} onClick={() => select([el.id])}>{el.name}</button>
      <div className="relative" style={{ width: duration * pps + 40 }}>
        <div className="absolute top-1 h-6 rounded bg-white/[.07]" style={{ left: el.start * pps, width: Math.max(4, (end - el.start) * pps) }}>
          {([0, 1] as const).map((side) => (
            <div key={side} title={side ? "Fin d'affichage" : "Début d'affichage"} className={cn("absolute top-0 h-full w-2.5 cursor-ew-resize touch-none rounded bg-white/15", side ? "right-0" : "left-0")}
              onPointerDown={(ev) => {
                const s0 = el.start, e0 = end;
                onDrag(ev, (dt) => patch(() => side ? { end: e0 + dt >= duration - 0.05 ? null : snap(Math.max(s0 + 0.1, e0 + dt)) } : { start: snap(Math.min(e0 - 0.1, s0 + dt)) }));
              }} />
          ))}
        </div>
        {el.clips.map((c) => (
          <div key={c.id} title={CLIP_LABEL[c.type]} className={cn("absolute top-1.5 h-5 cursor-grab touch-none overflow-hidden rounded bg-sky-600/80 pl-1 text-[10px] leading-5 whitespace-nowrap text-white", c.id === clipId && "bg-sky-400 text-slate-950 ring-1 ring-white")}
            style={{ left: c.start * pps, width: Math.max(14, c.duration * pps) }}
            onPointerDown={(ev) => {
              pickClip(el.id, c.id);
              const s0 = c.start;
              onDrag(ev, (dt) => patch((e) => ({ clips: e.clips.map((x) => (x.id === c.id ? { ...x, start: snap(s0 + dt) } : x)) })));
            }}>
            {CLIP_LABEL[c.type]}
            <div className="absolute top-0 right-0 h-full w-3 cursor-ew-resize border-r-4 border-white/70"
              onPointerDown={(ev) => {
                ev.stopPropagation();
                pickClip(el.id, c.id);
                const d0 = c.duration;
                onDrag(ev, (dt) => patch((e) => ({ clips: e.clips.map((x) => (x.id === c.id ? { ...x, duration: Math.max(0.1, snap(d0 + dt)) } : x)) })));
              }} />
          </div>
        ))}
        {(Object.keys(el.tracks) as AnimProp[]).flatMap((prop, row) => el.tracks[prop]!.map((k, i) => (
          <div key={prop + i} className="absolute z-10 flex h-6 w-6 -translate-x-1/2 cursor-grab touch-none items-center justify-center" style={{ left: k.t * pps, top: 4 + (row % 2) * 4 }}
            onPointerDown={(ev) => {
              pickKey(el.id, { prop, t: k.t });
              const t0 = k.t;
              let last = k.t;
              onDrag(ev, (dt) => {
                const t = snap(t0 + dt);
                patch((e) => {
                  const list = e.tracks[prop]!;
                  if (t !== last && list.some((x) => x.t === t)) return {};
                  const from = last;
                  last = t;
                  return { tracks: { ...e.tracks, [prop]: list.map((x) => (x.t === from ? { ...x, t } : x)).sort((a, b) => a.t - b.t) } };
                });
                pickKey(el.id, { prop, t: last });
              });
            }}>
            <div className={cn("h-2.5 w-2.5 rotate-45 bg-amber-300", keySel?.prop === prop && keySel.t === k.t && active && "ring-2 ring-white")} />
          </div>
        )))}
      </div>
    </div>
  );
});

function AudioRow({ track, pps, duration, onDrag }: { track: AudioTrack; pps: number; duration: number; onDrag: (e: PE, fn: DragFn) => void }) {
  const len = (track.trimEnd > track.trimStart ? track.trimEnd : track.length) - track.trimStart;
  return (
    <div className="flex h-8 border-b border-white/5">
      <div className="sticky left-0 z-20 flex shrink-0 items-center gap-1 truncate border-r border-white/10 bg-zinc-900 px-2 text-[11px] text-emerald-300" style={{ width: LABEL }}><Volume2 size={12} />{track.name}</div>
      <div className="relative" style={{ width: duration * pps + 40 }}>
        <div className="absolute top-1.5 h-5 cursor-grab touch-none rounded bg-emerald-600/70" style={{ left: track.at * pps, width: Math.max(10, len * pps) }}
          onPointerDown={(ev) => {
            const a0 = track.at;
            onDrag(ev, (dt) => update((p) => ({ ...p, audio: p.audio.map((a) => (a.id === track.id ? { ...a, at: Math.max(0, Math.round((a0 + dt) * 20) / 20) } : a)) })));
          }} />
      </div>
    </div>
  );
}

export function togglePlay() {
  if (clock.playing) { clock.pause(); stopAudio(); return; }
  clock.duration = scene().duration;
  if (clock.design || clock.time >= clock.duration) clock.seek(0);
  playScene(getState().project.audio, scene().id, clock.time);
  clock.play();
}
export const stopPlay = () => { clock.stop(); stopAudio(); };

export function Timeline({ size, setSize, clipId, setClipId, keySel, setKeySel }: {
  size: number; setSize: (s: number) => void; clipId: string | null; setClipId: (s: string | null) => void; keySel: KeySel | null; setKeySel: (k: KeySel | null) => void;
}) {
  const sc: Scene = useScene();
  const selection = useStore((s) => s.selection);
  const audio = useStore((s) => s.project.audio);
  const [pps, setPps] = useState(70);
  const [playing, setPlaying] = useState(false);
  const head = useRef<HTMLDivElement>(null);
  const timeLabel = useRef<HTMLSpanElement>(null);
  const ppsRef = useRef(pps);
  ppsRef.current = pps;

  useEffect(() => { clock.duration = sc.duration; }, [sc.duration, sc.id]);
  useEffect(() => {
    const paint = () => {
      if (head.current) head.current.style.transform = `translateX(${clock.time * ppsRef.current}px)`;
      if (timeLabel.current) timeLabel.current.textContent = clock.time.toFixed(2);
      setPlaying(clock.playing);
    };
    paint();
    return clock.subscribe(paint);
  }, [pps, size]);

  const fns = useRef({
    onDrag(ev: PE, fn: DragFn) {
      ev.stopPropagation();
      const x0 = ev.clientX;
      let moved = false, raf = 0, x = x0;
      const mv = (m: PointerEvent) => {
        x = m.clientX;
        if (!moved && Math.abs(x - x0) < 5) return;
        if (!moved) { moved = true; begin(); }
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => fn((x - x0) / ppsRef.current));
      };
      const up = () => {
        cancelAnimationFrame(raf);
        if (moved) { fn((x - x0) / ppsRef.current); commit(); }
        window.removeEventListener("pointermove", mv);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };
      window.addEventListener("pointermove", mv);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    pickClip(el: string, id: string) { select([el]); setClipId(id); },
    pickKey(el: string, k: KeySel) { select([el]); setKeySel(k); },
  }).current;

  const scrub = (ev: PE<HTMLDivElement>) => {
    const node = ev.currentTarget;
    node.setPointerCapture(ev.pointerId);
    clock.pause(); stopAudio();
    clock.duration = sc.duration;
    clock.seek((ev.clientX - node.getBoundingClientRect().left) / pps);
  };

  const clipOwner = sc.elements.find((e) => e.clips.some((c) => c.id === clipId) && selection.includes(e.id));
  const tracks = audio.filter((a) => a.sceneId === sc.id && a.event === "none");

  return (
    <div className="flex min-h-0 flex-col bg-zinc-900">
      <div className="no-scrollbar flex items-center gap-0.5 overflow-x-auto border-b border-white/10 px-1">
        <IconBtn label="Agrandir la timeline" disabled={size >= 2} onClick={() => setSize(size + 1)}><ChevronUp size={18} /></IconBtn>
        <IconBtn label="Réduire la timeline" disabled={size <= 0} onClick={() => setSize(size - 1)}><ChevronDown size={18} /></IconBtn>
        <IconBtn label="Retour au début" onClick={() => { clock.pause(); stopAudio(); clock.seek(0); }}><SkipBack size={18} /></IconBtn>
        <IconBtn label={playing ? "Pause" : "Lecture"} onClick={togglePlay} className="text-sky-300">{playing ? <Pause size={22} /> : <Play size={22} />}</IconBtn>
        <IconBtn label="Arrêt" onClick={stopPlay}><Square size={16} /></IconBtn>
        <span className="w-14 shrink-0 text-center text-xs text-zinc-300 tabular-nums"><span ref={timeLabel}>0.00</span>s</span>
        <label className="flex shrink-0 items-center gap-1 text-xs text-zinc-500">Durée
          <input type="number" className="ui-input w-16" min={1} max={600} step={0.5} value={sc.duration} onChange={(e) => +e.target.value > 0 && updateScene(sc.id, { duration: Math.min(600, +e.target.value) }, "dur")} />
        </label>
        <div className="flex-1" />
        {clipOwner && (
          <>
            <IconBtn label="Dupliquer l'animation" onClick={() => patchEls({ [clipOwner.id]: (e) => { const c = e.clips.find((x) => x.id === clipId)!; return { clips: [...e.clips, { ...c, id: uid(), start: c.start + c.duration }] }; } })}><Copy size={16} /></IconBtn>
            <IconBtn label="Supprimer l'animation" onClick={() => { patchEls({ [clipOwner.id]: (e) => ({ clips: e.clips.filter((x) => x.id !== clipId) }) }); setClipId(null); }}><Trash2 size={16} /></IconBtn>
          </>
        )}
        <IconBtn label="Dézoomer" onClick={() => setPps(Math.max(12, pps / 1.4))}><ZoomOut size={17} /></IconBtn>
        <IconBtn label="Zoomer" onClick={() => setPps(Math.min(400, pps * 1.4))}><ZoomIn size={17} /></IconBtn>
      </div>
      {size > 0 && (
        <div className="relative overflow-auto overscroll-contain" style={{ height: size === 1 ? "22vh" : "44vh" }}>
          <div className="relative" style={{ width: LABEL + sc.duration * pps + 40 }}>
            <div className="sticky top-0 z-30 flex h-7 bg-zinc-950">
              <div className="sticky left-0 z-10 shrink-0 bg-zinc-950 px-2 text-[10px] leading-7 text-zinc-500" style={{ width: LABEL }}>CALQUES</div>
              <div className="relative flex-1 cursor-pointer touch-none" onPointerDown={scrub} onPointerMove={(e) => e.buttons > 0 && e.currentTarget.hasPointerCapture(e.pointerId) && clock.seek((e.clientX - e.currentTarget.getBoundingClientRect().left) / pps)}>
                {Array.from({ length: Math.floor(sc.duration) + 1 }, (_, i) => (pps >= 35 || i % 5 === 0) && (
                  <span key={i} className="pointer-events-none absolute top-0 h-full border-l border-white/15 pl-1 text-[10px] leading-7 text-zinc-500" style={{ left: i * pps }}>{i}s</span>
                ))}
              </div>
            </div>
            {tracks.map((t) => <AudioRow key={t.id} track={t} pps={pps} duration={sc.duration} onDrag={fns.onDrag} />)}
            {[...sc.elements].reverse().map((el) => {
              const active = selection.includes(el.id);
              return <Track key={el.id} el={el} pps={pps} duration={sc.duration} active={active} clipId={active ? clipId : null} keySel={active ? keySel : null} {...fns} />;
            })}
            <div ref={head} className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-rose-500" style={{ left: LABEL }}>
              <div className="sticky top-0 -ml-[5px] h-3 w-3 rotate-45 bg-rose-500" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

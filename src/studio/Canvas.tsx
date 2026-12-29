import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PE } from "react";
import { Maximize, RotateCw, Grid3x3 } from "lucide-react";
import { Stage } from "../render/Stage";
import { evaluate } from "../engine/animate";
import type { El } from "../model/types";
import type { LiveData } from "../live/data";
import { animatedPatch, begin, clock, commit, getState, patchEls, rollback, scene, select, useScene, useStore, withGroup } from "../state/store";
import { IconBtn } from "./ui";

export type Tool = "select" | "pan";
interface View { x: number; y: number; z: number }
interface Box { x: number; y: number; w: number; h: number; rotation: number }
type Drag =
  | { kind: "move"; sx: number; sy: number; items: { id: string; b: Box }[]; started: boolean; tapId: string; wasSelected: boolean }
  | { kind: "resize"; sx: number; sy: number; id: string; b: Box; hx: number; hy: number; font?: number }
  | { kind: "rotate"; id: string; cx: number; cy: number; a0: number; r0: number }
  | { kind: "pan"; sx: number; sy: number; v: View }
  | { kind: "marquee"; x0: number; y0: number; x1: number; y1: number }
  | null;

/** rest = sans les décalages des animations (valeurs réellement éditées). */
const boxOf = (e: El, rest = false): Box => {
  const f = evaluate(e, clock.time, rest || clock.design, getState().project.theme);
  return { x: f.x, y: f.y, w: f.w, h: f.h, rotation: f.rotation };
};
const bounds = (bs: Box[]) => {
  const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
};

export function Canvas({ data, tool, multi, onEditText }: { data: LiveData; tool: Tool; multi: boolean; onEditText: () => void }) {
  const theme = useStore((s) => s.project.theme);
  const sc = useScene();
  const selection = useStore((s) => s.selection);
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 0.2 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [guides, setGuides] = useState<{ v?: number; h?: number }>({});
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [grid, setGrid] = useState(false);
  const [, setTick] = useState(0);
  const drag = useRef<Drag>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; mx: number; my: number; v: View } | null>(null);
  const lastTap = useRef({ t: 0, id: "" });
  const frame = useRef(0);
  const fitted = useRef(true);

  const fit = useCallback(() => {
    const h = host.current!;
    const z = Math.min((h.clientWidth - 24) / 1920, (h.clientHeight - 24) / 1080);
    fitted.current = true;
    setView({ z, x: (h.clientWidth - 1920 * z) / 2, y: (h.clientHeight - 1080 * z) / 2 });
  }, []);
  useLayoutEffect(() => {
    let last = { w: host.current!.clientWidth, h: host.current!.clientHeight };
    fit();
    const ro = new ResizeObserver(() => {
      const w = host.current!.clientWidth, h = host.current!.clientHeight;
      if (fitted.current) fit();
      else setView((v) => ({ ...v, x: v.x + (w - last.w) / 2, y: v.y + (h - last.h) / 2 }));
      last = { w, h };
    });
    ro.observe(host.current!);
    return () => ro.disconnect();
  }, [fit]);

  // Le cadre de sélection suit la tête de lecture.
  useEffect(() => clock.subscribe(() => setTick((t) => t + 1)), []);
  useEffect(() => setEditing(null), [sc.id]);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = host.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const toStage = (p: { x: number; y: number }) => ({ x: (p.x - view.x) / view.z, y: (p.y - view.y) / view.z });

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    fitted.current = false;
    setView((v) => {
      const z = Math.max(0.08, Math.min(3, v.z * factor));
      return { z, x: px - ((px - v.x) / v.z) * z, y: py - ((py - v.y) / v.z) * z };
    });
  }, []);
  useEffect(() => {
    const h = host.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = h.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.008));
      else { fitted.current = false; setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY })); }
    };
    h.addEventListener("wheel", wheel, { passive: false });
    return () => h.removeEventListener("wheel", wheel);
  }, [zoomAt]);

  function down(e: PE) {
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    host.current!.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      // Deux doigts : zoom + déplacement ; tout geste d'objet en cours est annulé.
      cancelAnimationFrame(frame.current);
      rollback();
      drag.current = null;
      setGuides({}); setMarquee(null);
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, v: viewRef.current };
      return;
    }
    if (pointers.current.size > 2) return;
    if (editing) { setEditing(null); commit(); }
    if (tool === "pan" || e.button === 1) { drag.current = { kind: "pan", sx: p.x, sy: p.y, v: view }; return; }

    const t = e.target as HTMLElement;
    const handle = t.closest<HTMLElement>("[data-handle]");
    const single = sel.length === 1 ? sel[0] : null;
    if (handle && single) {
      begin();
      const b = boxOf(single, true);
      if (handle.dataset.handle === "rot") {
        const cx = (b.x + b.w / 2) * view.z + view.x, cy = (b.y + b.h / 2) * view.z + view.y;
        drag.current = { kind: "rotate", id: single.id, cx, cy, a0: Math.atan2(p.y - cy, p.x - cx), r0: b.rotation };
      } else {
        const [hx, hy] = handle.dataset.handle!.split(",").map(Number);
        drag.current = { kind: "resize", sx: p.x, sy: p.y, id: single.id, b, hx, hy, font: single.type === "text" ? single.fontSize : undefined };
      }
      return;
    }
    const id = t.closest<HTMLElement>("[data-id]")?.dataset.id;
    const hit = id ? sc.elements.find((x) => x.id === id) : undefined;
    if (hit && !hit.locked) {
      const group = selection.includes(hit.id) ? selection : withGroup(hit.id);
      const additive = multi || e.shiftKey;
      const wasSelected = selection.includes(hit.id);
      const next = wasSelected ? selection : additive ? [...selection, ...group] : group;
      select(next);
      drag.current = {
        kind: "move", sx: p.x, sy: p.y, started: false, tapId: hit.id, wasSelected: wasSelected && additive,
        items: sc.elements.filter((x) => next.includes(x.id) && !x.locked).map((x) => ({ id: x.id, b: boxOf(x, true) })),
      };
    } else if (e.pointerType === "mouse" || multi) {
      const s = toStage(p);
      drag.current = { kind: "marquee", x0: s.x, y0: s.y, x1: s.x, y1: s.y };
    } else {
      // Au doigt, glisser sur le vide déplace la zone de travail.
      drag.current = { kind: "pan", sx: p.x, sy: p.y, v: view };
      select([]);
    }
  }

  function move(e: PE) {
    if (!pointers.current.has(e.pointerId)) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => apply(p, e.shiftKey));
  }

  function apply(p: { x: number; y: number }, shift: boolean) {
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const s = pinch.current;
      const z = Math.max(0.08, Math.min(3, s.v.z * (Math.hypot(a.x - b.x, a.y - b.y) / s.d)));
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      fitted.current = false;
      setView({ z, x: mx - ((s.mx - s.v.x) / s.v.z) * z, y: my - ((s.my - s.v.y) / s.v.z) * z });
      return;
    }
    const d = drag.current;
    if (!d) return;
    const z = viewRef.current.z;
    if (d.kind === "pan") {
      fitted.current = false;
      setView({ ...d.v, x: d.v.x + p.x - d.sx, y: d.v.y + p.y - d.sy });
    } else if (d.kind === "marquee") {
      const s = toStage(p);
      d.x1 = s.x; d.y1 = s.y;
      setMarquee({ x: Math.min(d.x0, s.x), y: Math.min(d.y0, s.y), w: Math.abs(s.x - d.x0), h: Math.abs(s.y - d.y0), rotation: 0 });
    } else if (d.kind === "move") {
      let dx = (p.x - d.sx) / z, dy = (p.y - d.sy) / z;
      if (!d.started) {
        if (Math.hypot(p.x - d.sx, p.y - d.sy) < 6 || !d.items.length) return;
        d.started = true;
        begin();
      }
      // Guides intelligents : bords et centres du plateau et des autres éléments.
      const moving = bounds(d.items.map((i) => i.b));
      const ids = new Set(d.items.map((i) => i.id));
      const others = scene().elements.filter((x) => !ids.has(x.id) && !x.hidden && x.w < 1900).map((x) => boxOf(x, true));
      const xs = [0, 960, 1920, ...others.flatMap((b) => [b.x, b.x + b.w / 2, b.x + b.w])];
      const ys = [0, 540, 1080, ...others.flatMap((b) => [b.y, b.y + b.h / 2, b.y + b.h])];
      const snap = (targets: number[], points: number[]) => {
        let best: { delta: number; at: number } | null = null;
        for (const t of targets) for (const pt of points) {
          const delta = t - pt;
          if (Math.abs(delta) < 8 / z && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, at: t };
        }
        return best;
      };
      const sx = snap(xs, [moving.x + dx, moving.x + moving.w / 2 + dx, moving.x + moving.w + dx]);
      const sy = snap(ys, [moving.y + dy, moving.y + moving.h / 2 + dy, moving.y + moving.h + dy]);
      if (sx) dx += sx.delta;
      if (sy) dy += sy.delta;
      setGuides({ v: sx?.at, h: sy?.at });
      patchEls(Object.fromEntries(d.items.map((i) => [i.id, (el: El) => animatedPatch(el, { x: Math.round(i.b.x + dx), y: Math.round(i.b.y + dy) })])));
    } else if (d.kind === "rotate") {
      let r = d.r0 + ((Math.atan2(p.y - d.cy, p.x - d.cx) - d.a0) * 180) / Math.PI;
      const near = Math.round(r / 45) * 45;
      if (Math.abs(r - near) < 4) r = near;
      patchEls({ [d.id]: (el) => animatedPatch(el, { rotation: Math.round(r) }) });
    } else if (d.kind === "resize") {
      const a = (d.b.rotation * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
      const gx = (p.x - d.sx) / z, gy = (p.y - d.sy) / z;
      const lx = gx * cos + gy * sin, ly = -gx * sin + gy * cos; // repère local de l'élément
      let w = Math.max(8, d.b.w + lx * d.hx), h = Math.max(4, d.b.h + ly * d.hy);
      if (d.hx && d.hy && (shift || d.font)) {
        const k = Math.max(w / d.b.w, h / d.b.h);
        w = d.b.w * k; h = d.b.h * k;
      }
      // Le bord opposé reste fixe.
      const ox = ((w - d.b.w) / 2) * d.hx, oy = ((h - d.b.h) / 2) * d.hy;
      const cx = d.b.x + d.b.w / 2 + ox * cos - oy * sin, cy = d.b.y + d.b.h / 2 + ox * sin + oy * cos;
      patchEls({
        [d.id]: (el) => ({
          ...animatedPatch(el, { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w: Math.round(w), h: Math.round(h) }),
          ...(d.font && d.hx && d.hy ? { fontSize: Math.round(d.font * (w / d.b.w)) } : {}),
        }),
      });
    }
  }

  function up(e: PE) {
    if (!pointers.current.has(e.pointerId)) return;
    const p = local(e);
    cancelAnimationFrame(frame.current);
    const d = drag.current;
    if (d && !pinch.current) apply(p, e.shiftKey);
    pointers.current.delete(e.pointerId);
    if (pinch.current) { if (pointers.current.size === 0) pinch.current = null; return; }
    drag.current = null;
    setGuides({});
    if (d?.kind === "marquee") {
      setMarquee(null);
      const x = Math.min(d.x0, d.x1), y = Math.min(d.y0, d.y1), w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
      const ids = sc.elements.filter((el) => !el.locked && !el.hidden && el.x >= x && el.y >= y && el.x + el.w <= x + w && el.y + el.h <= y + h).map((el) => el.id);
      select(w < 4 && h < 4 ? [] : ids);
    }
    if (d?.kind === "move" && !d.started) {
      const now = performance.now();
      if (lastTap.current.id === d.tapId && now - lastTap.current.t < 350) {
        select([d.tapId]); // double appui : élément seul
        const el = sc.elements.find((x) => x.id === d.tapId);
        if (el?.type === "text") { begin(); setEditing(el.id); }
        else onEditText();
      } else if (d.wasSelected) {
        const g = withGroup(d.tapId);
        select(getState().selection.filter((i) => !g.includes(i)));
      }
      lastTap.current = { t: now, id: d.tapId };
      return;
    }
    commit();
  }

  const sel = sc.elements.filter((x) => selection.includes(x.id) && !x.hidden);
  const screen = (b: { x: number; y: number; w: number; h: number; rotation?: number }) => ({
    left: b.x * view.z + view.x, top: b.y * view.z + view.y, width: b.w * view.z, height: b.h * view.z,
    transform: b.rotation ? `rotate(${b.rotation}deg)` : undefined,
  });
  const editEl = editing ? sc.elements.find((x) => x.id === editing) : undefined;

  return (
    <div ref={host} className="canvas-bg relative min-h-0 min-w-0 flex-1 touch-none overflow-hidden select-none"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      style={{ cursor: tool === "pan" ? "grab" : "default" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", transform: `translate(${view.x}px,${view.y}px) scale(${view.z})` }}>
        <div style={{ boxShadow: "0 0 0 2px #ffffff30, 0 30px 80px #000" }} className="h-full w-full">
          <Stage elements={sc.elements} theme={theme} data={data} clock={clock} />
        </div>
        {grid && <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: "linear-gradient(#ffffff22 2px,transparent 2px),linear-gradient(90deg,#ffffff22 2px,transparent 2px)", backgroundSize: "160px 135px" }} />}
      </div>

      {guides.v != null && <div className="pointer-events-none absolute w-px bg-fuchsia-400" style={{ left: guides.v * view.z + view.x, top: view.y, height: 1080 * view.z }} />}
      {guides.h != null && <div className="pointer-events-none absolute h-px bg-fuchsia-400" style={{ top: guides.h * view.z + view.y, left: view.x, width: 1920 * view.z }} />}
      {marquee && <div className="pointer-events-none absolute border border-sky-400 bg-sky-400/10" style={screen(marquee)} />}

      {!clock.playing && !editing && sel.map((e) => {
        const b = boxOf(e);
        const one = sel.length === 1 && !e.locked;
        return (
          <div key={e.id} className="pointer-events-none absolute border border-sky-400" style={{ ...screen(b), borderStyle: e.locked ? "dashed" : "solid" }}>
            {one && (
              <>
                {([[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const)
                  .filter(([hx, hy]) => (hx && hy) || (hx ? b.h * view.z > 70 : b.w * view.z > 70))
                  .map(([hx, hy]) => (
                    <div key={`${hx},${hy}`} data-handle={`${hx},${hy}`} className="pointer-events-auto absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                      style={{ left: `calc(${(hx + 1) * 50}% + ${hx * 6}px)`, top: `calc(${(hy + 1) * 50}% + ${hy * 6}px)` }}>
                      <div className="h-3 w-3 rounded-sm border-2 border-sky-500 bg-white" />
                    </div>
                  ))}
                <div data-handle="rot" className="pointer-events-auto absolute left-1/2 flex h-10 w-10 -translate-x-1/2 items-center justify-center" style={{ top: -52 }}>
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-500 text-white"><RotateCw size={15} /></div>
                </div>
              </>
            )}
          </div>
        );
      })}

      {editEl && (
        <textarea data-ui autoFocus defaultValue={editEl.text} onFocus={(e) => e.target.select()}
          onChange={(e) => patchEls({ [editEl.id]: { text: e.target.value } })}
          onBlur={() => { setEditing(null); commit(); }}
          onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.blur(); e.stopPropagation(); }}
          className="absolute z-10 resize-none rounded border-2 border-sky-400 bg-black/85 p-1 text-center text-white outline-none"
          style={{ ...screen(boxOf(editEl)), minHeight: 56, minWidth: 180, fontSize: Math.max(16, (editEl.fontSize ?? 40) * view.z * 0.8), transform: undefined }} />
      )}

      <div data-ui className="absolute right-2 bottom-2 flex items-center rounded-xl border border-white/10 bg-zinc-900/90">
        <IconBtn label="Grille" active={grid} onClick={() => setGrid(!grid)}><Grid3x3 size={17} /></IconBtn>
        <button className="ui-btn min-h-11 px-2 text-xs text-zinc-300 tabular-nums" onClick={() => zoomAt(host.current!.clientWidth / 2, host.current!.clientHeight / 2, 1.25)}>{Math.round(view.z * 100)}%</button>
        <IconBtn label="Ajuster à l'écran" onClick={fit}><Maximize size={17} /></IconBtn>
      </div>
    </div>
  );
}

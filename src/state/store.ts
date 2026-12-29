import { useSyncExternalStore } from "react";
import type { AnimProp, El, Project, Scene } from "../model/types";
import { newProject, uid } from "../model/factory";
import { Clock } from "../engine/clock";
import { kvGet, kvSet } from "./idb";
import { loadFonts, preloadAssets, validateProject } from "./assets";

export interface Version { id: string; label: string; at: number; project: Project }
export interface Publication { rev: number; at: number; mode: string }
export interface State {
  project: Project;
  sceneId: string;
  selection: string[];
  past: Project[];
  future: Project[];
  save: "saved" | "pending" | "saving" | "error";
  savedAt: number;
  previewedRev: number;
  published: Publication | null;
  pending: boolean;
  toast: string;
}

export const clock = new Clock(true);

let state: State = {
  project: newProject(), sceneId: "", selection: [], past: [], future: [], save: "saved", savedAt: 0,
  previewedRev: 0, published: null, pending: false, toast: "",
};
state.sceneId = state.project.scenes[0].id;

const subs = new Set<() => void>();
export const getState = () => state;
export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  subs.forEach((f) => f());
}
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => sel(state));
}
export const scene = (s: State = state): Scene => s.project.scenes.find((x) => x.id === s.sceneId) ?? s.project.scenes[0];
export const useScene = () => useStore((s) => scene(s));

let toastTimer = 0;
export function toast(msg: string) {
  setState({ toast: msg });
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => setState({ toast: "" }), 3500);
}

// ---------- Sauvegarde automatique ----------
let saveTimer = 0;
export async function saveNow() {
  clearTimeout(saveTimer);
  setState({ save: "saving" });
  const p = state.project;
  try {
    await kvSet("draft", p);
    setState({ save: state.project === p ? "saved" : "pending", savedAt: Date.now() });
  } catch {
    setState({ save: "error" });
  }
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveNow, 900);
}

// ---------- Historique ----------
let lastKey = "", lastAt = 0, inTx = false, txStart: Project | null = null;

export function update(fn: (p: Project) => Project, coalesce?: string) {
  const next = fn(state.project);
  if (next === state.project) return;
  const now = Date.now();
  const merge = inTx || (!!coalesce && coalesce === lastKey && now - lastAt < 900);
  lastKey = coalesce ?? ""; lastAt = now;
  setState({
    project: { ...next, rev: state.project.rev + 1 },
    past: merge ? state.past : [...state.past.slice(-99), state.project],
    future: [], save: "pending",
  });
  if (!inTx) scheduleSave();
}
/** Un geste complet = une seule étape d'annulation. */
export function begin() { if (!inTx) { inTx = true; txStart = state.project; } }
export function commit() {
  if (!inTx) return;
  inTx = false; lastKey = "";
  if (txStart && txStart !== state.project) {
    setState({ past: [...state.past.slice(-99), txStart] });
    scheduleSave();
  }
  txStart = null;
}
export function rollback() {
  if (!inTx) return;
  inTx = false;
  if (txStart) setState({ project: txStart, save: "saved" });
  txStart = null;
  scheduleSave();
}
function travel(from: "past" | "future") {
  const stack = state[from];
  if (!stack.length) return;
  const target = stack[stack.length - 1];
  const other = from === "past" ? "future" : "past";
  const project = { ...target, rev: state.project.rev + 1 };
  setState({
    project, [from]: stack.slice(0, -1), [other]: [...state[other], state.project], save: "pending",
    sceneId: project.scenes.some((s) => s.id === state.sceneId) ? state.sceneId : project.scenes[0].id,
  } as Partial<State>);
  lastKey = "";
  scheduleSave();
}
export const undo = () => travel("past");
export const redo = () => travel("future");

// ---------- Scènes et éléments ----------
export function updateScene(id: string, patch: Partial<Scene>, coalesce?: string) {
  update((p) => ({ ...p, scenes: p.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)) }), coalesce);
}
export function setElements(fn: (els: El[]) => El[], coalesce?: string) {
  const id = scene().id;
  update((p) => ({ ...p, scenes: p.scenes.map((s) => (s.id === id ? { ...s, elements: fn(s.elements) } : s)) }), coalesce);
}

/** Modifie des éléments ; les éléments partagés sont répercutés sur toutes les scènes. */
export function patchEls(patches: Record<string, Partial<El> | ((e: El) => Partial<El>)>, coalesce?: string) {
  const sc = scene();
  const sharedPatch = new Map<string, Partial<El>>();
  const local = new Map<string, Partial<El>>();
  for (const e of sc.elements) {
    const p = patches[e.id];
    if (!p) continue;
    const v = typeof p === "function" ? p(e) : p;
    local.set(e.id, v);
    if (e.sharedId && !("sharedId" in v) && !("groupId" in v)) sharedPatch.set(e.sharedId, v);
  }
  if (!local.size) return;
  update((pr) => ({
    ...pr,
    scenes: pr.scenes.map((s) => {
      let changed = false;
      const elements = s.elements.map((e) => {
        const v = s.id === sc.id ? local.get(e.id) : e.sharedId ? sharedPatch.get(e.sharedId) : undefined;
        if (!v) return e;
        changed = true;
        return { ...e, ...v };
      });
      return changed ? { ...s, elements } : s;
    }),
  }), coalesce);
}

/** Écrit une valeur animable : dans le point clé courant si la piste existe, sinon dans la valeur de base. */
export function animatedPatch(e: El, values: Partial<Record<AnimProp, number | string>>): Partial<El> {
  const patch: Record<string, unknown> = {};
  let tracks = e.tracks;
  const t = Math.round(clock.time * 20) / 20;
  for (const [prop, v] of Object.entries(values) as [AnimProp, number | string][]) {
    const tr = tracks[prop];
    if (tr?.length) {
      const i = tr.findIndex((k) => Math.abs(k.t - t) < 0.05);
      const next = i >= 0 ? tr.map((k, j) => (j === i ? { ...k, v } : k)) : [...tr, { t, v, ease: "easeInOut" as const }].sort((a, b) => a.t - b.t);
      tracks = { ...tracks, [prop]: next };
    } else {
      patch[prop === "color" ? "fill" : prop] = v;
    }
  }
  if (tracks !== e.tracks) patch.tracks = tracks;
  return patch as Partial<El>;
}

export const selected = () => scene().elements.filter((e) => state.selection.includes(e.id));
export const select = (ids: string[]) => setState({ selection: ids });
/** Sélectionne l'élément et les membres de son groupe. */
export function withGroup(id: string) {
  const els = scene().elements;
  const g = els.find((e) => e.id === id)?.groupId;
  return g ? els.filter((e) => e.groupId === g).map((e) => e.id) : [id];
}

export function addElements(list: El[]) {
  setElements((els) => [...els, ...list]);
  select(list.map((e) => e.id));
}

export function cloneEls(list: El[], offset = 0, keepShared = false): El[] {
  const groups = new Map<string, string>();
  return list.map((e) => {
    if (e.groupId && !groups.has(e.groupId)) groups.set(e.groupId, uid());
    return {
      ...structuredClone(e), id: uid(), x: e.x + offset, y: e.y + offset, locked: offset ? false : e.locked,
      groupId: e.groupId && groups.get(e.groupId), sharedId: keepShared ? e.sharedId : undefined,
    };
  });
}

export function duplicateSelection() {
  const s = selected();
  if (s.length) addElements(cloneEls(s, 30));
}
export function deleteSelection() {
  const ids = new Set(selected().filter((e) => !e.locked).map((e) => e.id));
  if (!ids.size) return toast(state.selection.length ? "Élément verrouillé : déverrouillez-le d'abord." : "Aucune sélection.");
  setElements((els) => els.filter((e) => !ids.has(e.id)));
  select([]);
}
export function goScene(id: string) {
  if (id === state.sceneId) return;
  clock.stop();
  setState({ sceneId: id, selection: [] });
}

export async function boot() {
  await preloadAssets();
  const [draft, pub, previewed, pend] = await Promise.all([
    kvGet<Project>("draft"), kvGet<{ project: Project; at: number; mode: string }>("published"),
    kvGet<number>("previewedRev"), kvGet<unknown>("pending"),
  ]);
  if (draft && validateProject(draft)) setState({ project: draft, sceneId: draft.scenes[0].id });
  else if (draft) toast("Brouillon illisible : un nouveau projet a été ouvert (l'ancien reste dans les versions).");
  setState({
    published: pub ? { rev: pub.project.rev, at: pub.at, mode: pub.mode } : null,
    previewedRev: previewed ?? 0, pending: !!pend,
  });
  await loadFonts(state.project);
}

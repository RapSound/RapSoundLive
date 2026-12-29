import type { Project } from "../model/types";
import { kvDel, kvGet, kvSet } from "./idb";
import { broadcast } from "../live/data";
import { validateProject } from "./assets";
import { getState, setState, toast, update, goScene, type Version } from "./store";

export type PublishMode = "now" | "next" | "deferred";
export interface Published { project: Project; at: number; mode: PublishMode }

export async function addVersion(label: string, project = getState().project) {
  const list = (await kvGet<Version[]>("versions")) ?? [];
  const v: Version = { id: Math.random().toString(36).slice(2), label, at: Date.now(), project };
  await kvSet("versions", [v, ...list].slice(0, 30));
}

export async function publish(mode: PublishMode) {
  const project = getState().project;
  if (!validateProject(project)) return toast("Publication refusée : le projet contient une erreur.");
  try {
    const current = await kvGet<Published>("published");
    if (current) await kvSet("lastGood", current);
    const next: Published = { project, at: Date.now(), mode };
    if (mode === "deferred") {
      await kvSet("pending", next);
      setState({ pending: true });
    } else {
      await kvSet("published", next);
      await kvDel("pending");
      setState({ published: { rev: project.rev, at: next.at, mode }, pending: false });
    }
    await addVersion(`Publication (${mode === "deferred" ? "différée" : mode === "next" ? "prochaine scène" : "immédiate"})`, project);
    broadcast({ type: "rapsound:published", mode });
    toast(mode === "deferred" ? "Publication programmée à la fin du direct." : "Version publiée sur le plateau public.");
  } catch {
    toast("Échec de la publication : la version précédente reste en ligne.");
  }
}

export async function promotePending() {
  const p = await kvGet<Published>("pending");
  if (!p || !validateProject(p.project)) return false;
  await kvSet("published", { ...p, at: Date.now() });
  await kvDel("pending");
  setState({ pending: false, published: { rev: p.project.rev, at: Date.now(), mode: p.mode } });
  return true;
}

export async function cancelPending() {
  await kvDel("pending");
  setState({ pending: false });
}

export async function markPreviewed() {
  const rev = getState().project.rev;
  setState({ previewedRev: rev });
  await kvSet("previewedRev", rev);
}

export function replaceProject(p: Project) {
  addVersion("Avant remplacement").catch(() => {});
  update(() => p);
  goScene(p.scenes[0].id);
  setState({ sceneId: p.scenes[0].id, selection: [] });
}

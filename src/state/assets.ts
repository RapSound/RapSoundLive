import { useSyncExternalStore } from "react";
import { assetGet, assetKeys, assetPut } from "./idb";
import { unzip, zip } from "./zip";
import { uid } from "../model/factory";
import type { Project } from "../model/types";

const urls = new Map<string, string>();
const subs = new Set<() => void>();
let version = 0;
const bump = () => { version++; subs.forEach((f) => f()); };

export const useAssetVersion = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version);

export const assetUrl = (ref?: string) => (ref?.startsWith("asset:") ? urls.get(ref.slice(6)) : ref || undefined);

function register(id: string, blob: Blob) {
  const old = urls.get(id);
  if (old) URL.revokeObjectURL(old);
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  if (blob.type.startsWith("image/")) { const i = new Image(); i.src = url; i.decode().catch(() => {}); }
}

/** Précharge toutes les ressources (et recharge celles ajoutées dans un autre onglet). */
export async function preloadAssets() {
  const keys = await assetKeys();
  await Promise.all(keys.filter((k) => !urls.has(k)).map(async (k) => {
    const b = await assetGet(k);
    if (b) register(k, b);
  }));
  bump();
}

export async function addAsset(blob: Blob, id = uid()) {
  await assetPut(id, blob);
  register(id, blob);
  bump();
  return id;
}

/** Réduit les grandes images avant stockage pour préserver la fluidité sur mobile. */
export async function importImage(file: File, max = 1920) {
  if (!file.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image.");
  if (file.type === "image/svg+xml" || file.type === "image/gif") return { id: await addAsset(file), w: 600, h: 600 };
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Conversion impossible"))), "image/webp", 0.88));
  return { id: await addAsset(blob), w: c.width, h: c.height };
}

export async function loadFonts(p: Project) {
  for (const f of p.fonts) {
    const url = urls.get(f.assetId);
    if (!url || [...document.fonts].some((x) => x.family === f.family)) continue;
    try {
      const face = new FontFace(f.family, `url(${url})`);
      await face.load();
      document.fonts.add(face);
    } catch { /* police illisible : repli système */ }
  }
}

/** Projet complet : project.json + tous les médias (images, vidéos, sons, polices). */
export async function exportProject(p: Project) {
  const json = JSON.stringify(p);
  const assets: Record<string, { file: string; type: string }> = {};
  const files: [string, Blob][] = [];
  for (const k of await assetKeys()) {
    const blob = json.includes(k) ? await assetGet(k) : undefined;
    if (!blob) continue;
    const file = `media/${k}.${(blob.type.split("/")[1] || "bin").split(/[+;]/)[0]}`;
    assets[k] = { file, type: blob.type };
    files.push([file, blob]);
  }
  const missing = Array.from(json.matchAll(/asset:([\w-]+)|"assetId":"([\w-]+)"/g), (m) => m[1] ?? m[2]).filter((id) => !assets[id]).length;
  const manifest = new Blob([JSON.stringify({ format: "rapsound-studio", project: p, assets })], { type: "application/json" });
  return { blob: await zip([["project.json", manifest], ...files]), missing };
}

export function validateProject(p: unknown): p is Project {
  const x = p as Project;
  return !!x && x.version === 1 && !!x.theme && Array.isArray(x.scenes) && x.scenes.length > 0 &&
    x.scenes.every((s) => Array.isArray(s.elements) && !!s.transition && s.elements.every((e) => e && typeof e.x === "number" && Array.isArray(e.clips) && !!e.tracks)) &&
    Array.isArray(x.audio) && Array.isArray(x.library) && Array.isArray(x.presets) && Array.isArray(x.fonts);
}

export async function importProject(file: File): Promise<Project> {
  const isZip = (await file.slice(0, 2).text()) === "PK";
  const entries = isZip ? await unzip(file) : new Map<string, Blob>([["project.json", file]]);
  const key = Array.from(entries.keys()).find((n) => n.endsWith("project.json"));
  const data = key ? JSON.parse(await entries.get(key)!.text()) : null;
  if (data?.format !== "rapsound-studio" || !validateProject(data.project)) throw new Error("Fichier de projet invalide.");
  const root = key!.slice(0, -"project.json".length);
  const media: [string, Blob][] = [];
  for (const [id, a] of Object.entries<string | { file: string; type: string }>(data.assets ?? {})) {
    if (typeof a === "string") { if (a.startsWith("data:")) media.push([id, await (await fetch(a)).blob()]); continue; } // ancien .json
    const body = entries.get(root + a.file);
    if (!body) throw new Error("Média manquant dans le projet : " + a.file);
    media.push([id, new Blob([body], { type: a.type })]);
  }
  for (const [id, blob] of media) await addAsset(blob, id);
  return data.project;
}

export const importMedia = async (file: File) => (file.type.startsWith("video/") ? addAsset(file) : (await importImage(file)).id);

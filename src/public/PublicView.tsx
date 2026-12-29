import { useEffect, useRef, useState } from "react";
import type { Project } from "../model/types";
import { broadcast, connectBridge, detectEvents, emptyData, mergeData, type BridgeMessage, type LiveData } from "../live/data";
import { kvGet } from "../state/idb";
import { importProject, loadFonts, preloadAssets, validateProject } from "../state/assets";
import { promotePending, type Published } from "../state/publish";
import { fireEvent, unlockAudio } from "../engine/audio";
import { Player } from "../render/Player";

/** Charge la version publiée, avec repli sur la dernière version fonctionnelle. */
async function loadPublished(): Promise<Project | null> {
  await preloadAssets();
  for (const key of ["published", "lastGood"]) {
    const p = await kvGet<Published>(key);
    if (p && validateProject(p.project)) {
      await loadFonts(p.project);
      return p.project;
    }
  }
  return null;
}

/** Projet livré avec le site : #plateau?projet=duel charge projets/duel.rapsound.zip */
async function loadHosted(name: string): Promise<Project> {
  await preloadAssets();
  const r = await fetch(`projets/${name.replace(/[^\w-]/g, "")}.rapsound.zip`);
  if (!r.ok) throw new Error("Projet introuvable");
  const p = await importProject(new File([await r.blob()], "projet.zip"));
  await loadFonts(p);
  return p;
}

/** Plateau public : #plateau  (options : ?projet=nom  ?ws=wss://…  &obs=1 pour masquer les boutons) */
export function PublicView() {
  const params = new URLSearchParams(location.hash.split("?")[1] ?? "");
  const obs = params.get("obs") === "1";
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [sceneKey, setSceneKey] = useState("intro");
  const [data, setData] = useState<LiveData>(emptyData);
  const [sound, setSound] = useState(false);
  const [run, setRun] = useState(0);
  const projectRef = useRef<Project | null>(null);
  const waiting = useRef<Project | null>(null);
  const dataRef = useRef(data);

  const swap = (p: Project | null) => { if (p) { projectRef.current = p; waiting.current = null; setProject(p); } };

  useEffect(() => {
    const hosted = params.get("projet");
    (hosted ? loadHosted(hosted) : loadPublished()).then((p) => { projectRef.current = p; setProject(p); }).catch(() => setProject(null));

    const onMessage = (m: BridgeMessage) => {
      if (m.type === "rapsound:data") {
        const prev = dataRef.current;
        const next = mergeData(prev, m.payload);
        dataRef.current = next;
        setData(next);
        detectEvents(prev, next).forEach((e) => fireEvent(projectRef.current?.audio ?? [], e));
        if (m.payload.live === false) promotePending().then(async (ok) => { if (ok && !hosted) swap(await loadPublished()); }).catch(() => {});
      } else if (m.type === "rapsound:scene") {
        if (waiting.current) swap(waiting.current);
        setSceneKey(m.scene);
        setRun((r) => r + 1);
      } else if (m.type === "rapsound:event") {
        fireEvent(projectRef.current?.audio ?? [], m.name);
      } else if (m.type === "rapsound:published" && !hosted && m.mode !== "deferred") {
        loadPublished().then((p) => {
          if (m.mode === "next" && projectRef.current) waiting.current = p;
          else swap(p);
        }).catch(() => { /* la version affichée est conservée */ });
      }
    };
    const off = connectBridge(onMessage, params.get("ws"));
    broadcast({ type: "rapsound:hello" }); // LIVE CONTROL peut renvoyer son état

    const step = (d: number) => {
      const list = projectRef.current?.scenes;
      if (!list) return;
      if (waiting.current) swap(waiting.current);
      setSceneKey((cur) => {
        const i = Math.max(0, list.findIndex((s) => s.id === cur || s.key === cur));
        const n = list[(i + d + list.length) % list.length];
        return n.key ?? n.id;
      });
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") step(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") step(-1);
    };
    window.addEventListener("keydown", key);
    return () => { off(); window.removeEventListener("keydown", key); };
  }, []);

  // Décompte local entre deux envois du chronomètre réel.
  useEffect(() => {
    if (!data.voteOpen) return;
    const t = setInterval(() => setData((d) => {
      const n = { ...d, timer: Math.max(0, d.timer - 1) };
      dataRef.current = n;
      return n;
    }), 1000);
    return () => clearInterval(t);
  }, [data.voteOpen]);

  if (project === undefined) return <div className="flex h-dvh items-center justify-center bg-black text-sm text-zinc-500">Chargement du plateau…</div>;
  if (!project)
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-black p-6 text-center text-zinc-400">
        <p>{params.get("projet") ? "Projet introuvable sur ce site." : "Aucune version publiée sur cet appareil."}</p>
        <a href="#studio" onClick={() => setTimeout(() => location.reload())} className="rounded-lg bg-zinc-800 px-4 py-3 text-zinc-100">Ouvrir le studio</a>
      </div>
    );

  const sc = project.scenes.find((s) => s.id === sceneKey || s.key === sceneKey) ?? project.scenes[0];
  return (
    <div className="h-dvh w-screen bg-black">
      <Player project={project} sceneId={sc.id} run={run} data={data} muted={!sound} />
      {!obs && !sound && project.audio.length > 0 && (
        <button onClick={() => { unlockAudio(); setSound(true); }} className="fixed bottom-3 left-3 rounded-full bg-white/15 px-4 py-2 text-xs text-white">Activer le son</button>
      )}
    </div>
  );
}

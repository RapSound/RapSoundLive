import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Project, Scene, Transition } from "../model/types";
import type { LiveData } from "../live/data";
import { Clock } from "../engine/clock";
import { runTransition } from "../engine/transitions";
import { playScene, stopAudio, fireEvent } from "../engine/audio";
import { Stage } from "./Stage";

interface Layer { key: number; scene: Scene; clock: Clock; project: Project; transition: Transition }

/** Lit les scènes avec leurs transitions, dans un cadre 16:9 ajusté au conteneur. */
export function Player({ project, sceneId, data, run, muted }: { project: Project; sceneId: string; data: LiveData; run: number; muted?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const counter = useRef(0);
  const [layers, setLayers] = useState<Layer[]>([]);
  const nodes = useRef(new Map<number, HTMLDivElement>());

  useLayoutEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setScale(Math.min(el.clientWidth / 1920, el.clientHeight / 1080)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const scene = project.scenes.find((s) => s.id === sceneId) ?? project.scenes[0];
    const clock = new Clock();
    const layer: Layer = { key: ++counter.current, scene, clock, project, transition: scene.transition };
    setLayers((l) => [...l.slice(-1), layer]);
    clock.play();
    if (!muted) {
      playScene(project.audio, scene.id, 0);
      if (scene.elements.some((e) => e.src?.startsWith("{{artist"))) fireEvent(project.audio, "artist");
      if (scene.key === "ranking") fireEvent(project.audio, "ranking");
      if (scene.key === "top5") fireEvent(project.audio, "top5");
    }
    return () => clock.pause();
  }, [sceneId, project, run, muted]);

  useEffect(() => () => stopAudio(), []);

  useLayoutEffect(() => {
    if (layers.length < 2) return;
    const [prev, cur] = layers;
    const out = nodes.current.get(prev.key), inn = nodes.current.get(cur.key);
    if (!out || !inn) return;
    const tr = runTransition(cur.transition, stage.current!, out, inn, cur.project.theme);
    let alive = true;
    tr.done.then(() => {
      if (!alive) return;
      tr.cancel();
      setLayers((l) => l.filter((x) => x.key !== prev.key));
    });
    return () => { alive = false; tr.cancel(); };
  }, [layers]);

  return (
    <div ref={box} className="relative h-full w-full overflow-hidden bg-black">
      <div ref={stage} style={{ position: "absolute", left: "50%", top: "50%", width: 1920, height: 1080, overflow: "hidden", transform: `translate(-50%,-50%) scale(${scale})` }}>
        {layers.map((l) => (
          <div key={l.key} ref={(n) => { if (n) nodes.current.set(l.key, n); else nodes.current.delete(l.key); }} style={{ position: "absolute", inset: 0 }}>
            <Stage elements={l.scene.elements} theme={l.project.theme} data={data} clock={l.clock} />
          </div>
        ))}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { unlockAudio } from "../engine/audio";
import { emptyData, type LiveData } from "../live/data";
import { Player } from "../render/Player";
import { toast, useStore } from "../state/store";
import { Btn } from "./ui";

/** Export vidéo : lit toutes les scènes en plein écran et enregistre l'onglet (ordinateur). */
export function Recorder({ onClose }: { onClose: () => void }) {
  const project = useStore((s) => s.project);
  const [data] = useState<LiveData>(emptyData);
  const [index, setIndex] = useState(-1);
  const stop = useRef<() => void>(() => {});
  const supported = !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== "undefined";

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: true } as DisplayMediaStreamOptions);
      unlockAudio();
      const rec = new MediaRecorder(stream, { videoBitsPerSecond: 8_000_000 });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = rec.mimeType || "video/webm";
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(chunks, { type }));
        a.download = project.name.replace(/[^\wÀ-ÿ-]+/g, "_") + (type.includes("mp4") ? ".mp4" : ".webm");
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        onClose();
      };
      stop.current = () => { if (rec.state !== "inactive") rec.stop(); };
      stream.getVideoTracks()[0].onended = () => stop.current();
      rec.start(500);
      setIndex(0);
    } catch {
      toast("Enregistrement annulé ou refusé.");
    }
  };

  useEffect(() => {
    if (index < 0) return;
    const t = setTimeout(() => (index + 1 < project.scenes.length ? setIndex(index + 1) : stop.current()), project.scenes[index].duration * 1000);
    return () => clearTimeout(t);
  }, [index]);
  useEffect(() => () => stop.current(), []);

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black" onClick={() => index >= 0 && stop.current()}>
      {index >= 0 ? (
        <Player project={project} sceneId={project.scenes[index].id} run={index} data={data} />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-zinc-300">
          <p>{supported ? "Choisissez « cet onglet » et cochez le partage audio. Un clic arrête l'enregistrement." : "Ce navigateur ne permet pas l'enregistrement : utilisez Chrome ou Edge sur ordinateur."}</p>
          {supported && <Btn primary onClick={start}>Démarrer l'enregistrement</Btn>}
          <Btn onClick={onClose}>Fermer</Btn>
        </div>
      )}
    </div>,
    document.body,
  );
}

import { useEffect, useState } from "react";
import { Download, Upload, Save, Copy, FilePlus2, ExternalLink, History } from "lucide-react";
import { newProject, uid } from "../model/factory";
import { kvGet, kvSet } from "../state/idb";
import { exportProject, importProject, loadFonts } from "../state/assets";
import { getState, saveNow, setState, toast, update, useStore, type Version } from "../state/store";
import { addVersion, cancelPending, publish, replaceProject } from "../state/publish";
import { Btn, FileButton, Modal } from "./ui";
import { VariablesPanel } from "./VariablesPanel";
import { MyProjects } from "./MyProjects";

export function publishStatus(rev: number, previewedRev: number, published: { rev: number } | null) {
  if (published?.rev === rev) return { label: "Publié", cls: "bg-emerald-500/20 text-emerald-300" };
  if (previewedRev === rev) return { label: "Prévisualisé", cls: "bg-sky-500/20 text-sky-300" };
  return { label: "Brouillon", cls: "bg-amber-500/20 text-amber-300" };
}

export function PublishDialog({ live, onClose, onPreview }: { live: boolean; onClose: () => void; onPreview: () => void }) {
  const previewed = useStore((s) => s.previewedRev === s.project.rev);
  const pending = useStore((s) => s.pending);
  const published = useStore((s) => s.published);
  const [inLive, setInLive] = useState(live);
  const go = (mode: "now" | "next" | "deferred") => {
    if (mode === "now" && inLive && !confirm("Le direct est en cours. Remplacer le plateau public immédiatement ?")) return;
    publish(mode);
    onClose();
  };
  return (
    <Modal title="Publier sur le plateau public" onClose={onClose}>
      <p>Votre travail reste un brouillon tant que vous ne publiez pas.{published && ` Dernière publication : ${new Date(published.at).toLocaleString("fr-FR")}.`}</p>
      {!previewed && (
        <div className="rounded-lg border border-amber-400/40 p-3 text-amber-200">
          Cette version n'a pas encore été prévisualisée.
          <Btn className="mt-2 w-full" onClick={() => { onClose(); onPreview(); }}>Prévisualiser d'abord</Btn>
        </div>
      )}
      <label className="flex items-center justify-between">Un live est en cours
        <input type="checkbox" className="h-5 w-5" checked={inLive} disabled={live} onChange={(e) => setInLive(e.target.checked)} />
      </label>
      {inLive ? (
        <div className="grid gap-2">
          <Btn primary onClick={() => go("next")}>Au prochain changement de scène (recommandé)</Btn>
          <Btn onClick={() => go("deferred")}>Différer à la fin du live</Btn>
          <Btn danger onClick={() => go("now")}>Publier immédiatement…</Btn>
        </div>
      ) : (
        <Btn primary className="w-full" onClick={() => go("now")}>Confirmer la publication</Btn>
      )}
      {pending && <Btn className="w-full" onClick={() => { cancelPending(); toast("Publication différée annulée."); }}>Annuler la publication différée</Btn>}
    </Modal>
  );
}

export function ProjectMenu({ onClose }: { onClose: () => void }) {
  const name = useStore((s) => s.project.name);
  const savedAt = useStore((s) => s.savedAt);
  const [versions, setVersions] = useState<Version[]>([]);
  const refresh = () => kvGet<Version[]>("versions").then((v) => setVersions(v ?? []));
  useEffect(() => { refresh(); }, []);

  return (
    <Modal title="Projet" onClose={onClose}>
      <input className="ui-input w-full" aria-label="Nom du projet" value={name} onChange={(e) => update((p) => ({ ...p, name: e.target.value }), "pname")} />
      <p className="text-xs text-zinc-500">Sauvegarde automatique active{savedAt ? ` · dernière : ${new Date(savedAt).toLocaleTimeString("fr-FR")}` : ""}.</p>
      <VariablesPanel />
      <MyProjects onClose={onClose} />
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={async () => { await saveNow(); await addVersion("Sauvegarde manuelle"); await refresh(); toast("Version enregistrée."); }}><Save size={15} />Sauvegarder</Btn>
        <Btn onClick={async () => {
          await addVersion("Original avant duplication");
          update((p) => ({ ...p, id: uid(), name: p.name + " (copie)" }));
          await refresh();
          toast("Vous travaillez sur la copie ; l'original est dans les versions.");
        }}><Copy size={15} />Dupliquer</Btn>
        <Btn onClick={async () => {
          try {
            const { blob, missing } = await exportProject(getState().project);
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = name.replace(/[^\wÀ-ÿ-]+/g, "_") + ".rapsound.zip";
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
            if (missing) toast(`Attention : ${missing} média(s) introuvable(s) dans cet export.`);
          } catch { toast("Export impossible."); }
        }}><Download size={15} />Exporter le projet</Btn>
        <FileButton accept=".zip,.json,application/zip,application/json" onFile={async (f) => {
          try {
            const p = await importProject(f);
            replaceProject(p);
            await loadFonts(p);
            toast("Projet importé.");
            onClose();
          } catch (e) { toast((e as Error).message || "Import impossible."); }
        }}><Upload size={15} />Importer un projet</FileButton>
        <Btn onClick={() => { if (confirm("Créer un nouveau projet ? L'actuel sera conservé dans les versions.")) { replaceProject(newProject()); onClose(); } }}><FilePlus2 size={15} />Nouveau</Btn>
        <Btn onClick={() => window.open(location.href.split("#")[0] + "#plateau", "_blank")}><ExternalLink size={15} />Plateau public</Btn>
      </div>
      <Btn className="w-full" onClick={async () => {
        const last = await kvGet<{ project: Version["project"] }>("lastGood");
        if (!last) return toast("Aucune publication antérieure.");
        if (!confirm("Remettre en ligne la publication précédente ?")) return;
        const current = await kvGet("published");
        await kvSet("published", { project: last.project, at: Date.now(), mode: "now" });
        await kvSet("lastGood", current);
        setState({ published: { rev: last.project.rev, at: Date.now(), mode: "now" } });
        new BroadcastChannel("rapsound-live").postMessage({ type: "rapsound:published", mode: "now" });
        toast("Publication précédente restaurée.");
      }}>Restaurer la publication précédente</Btn>
      <h3 className="flex items-center gap-2 pt-2 text-xs font-semibold text-zinc-500 uppercase"><History size={14} />Historique des versions</h3>
      {versions.map((v) => (
        <div key={v.id} className="flex items-center justify-between gap-2 border-b border-white/5 pb-2">
          <div className="min-w-0"><div className="truncate">{v.label}</div><div className="text-xs text-zinc-500">{new Date(v.at).toLocaleString("fr-FR")}</div></div>
          <Btn onClick={() => { replaceProject(v.project); toast("Version restaurée (annulable)."); onClose(); }}>Restaurer</Btn>
        </div>
      ))}
      {!versions.length && <p className="text-xs text-zinc-500">Aucune version enregistrée.</p>}
    </Modal>
  );
}

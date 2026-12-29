import type { El } from "../model/types";
import { importMedia } from "../state/assets";
import { toast, update, useStore } from "../state/store";
import { Btn, FileButton } from "./ui";

export function VariablesPanel() {
  const project = useStore((s) => s.project);
  const sceneId = useStore((s) => s.sceneId);
  const scene = project.scenes.find((s) => s.id === sceneId) ?? project.scenes[0];
  const all = project.scenes.flatMap((s) => s.elements);
  const names = Array.from(new Set(all.flatMap((e) => (e.varName ? [e.varName] : []))));
  const patch = (match: (e: El) => boolean, change: Partial<El>, key: string) =>
    update((p) => ({ ...p, scenes: p.scenes.map((s) => ({ ...s, elements: s.elements.map((e) => (match(e) ? { ...e, ...change } : e)) })) }), key);

  const media = (e: El) => e.type === "image" || e.type === "video";
  const editable = (e: El) => media(e) || e.type === "text" || e.type === "bar" || e.type === "ring";

  return (
    <section className="grid gap-2 rounded-lg border border-white/10 p-3">
      <h3 className="text-xs font-semibold text-zinc-500 uppercase">Variables</h3>
      {names.map((n) => {
        const e = all.find((x) => x.varName === n)!;
        return (
          <label key={n} className="grid gap-1 text-xs">{n}
            {media(e) ? (
              <span className="flex gap-2">
                <FileButton accept={e.type === "video" ? "video/*" : "image/*"} className="flex-1" onFile={async (f) => {
                  try { patch((x) => x.varName === n, { varValue: "asset:" + (await importMedia(f)) }, "var-" + n); }
                  catch (err) { toast((err as Error).message); }
                }}>Remplacer</FileButton>
                {e.varValue && <Btn onClick={() => patch((x) => x.varName === n, { varValue: undefined }, "reset-" + n)}>Original</Btn>}
              </span>
            ) : (
              <input className="ui-input w-full" value={e.varValue ?? ""} placeholder={e.text ?? "0 à 100"}
                onChange={(ev) => patch((x) => x.varName === n, { varValue: ev.target.value || undefined }, "var-" + n)} />
            )}
          </label>
        );
      })}
      <details>
        <summary className="cursor-pointer text-xs">Définir les variables de « {scene.name} »</summary>
        {scene.elements.filter(editable).map((e) => (
          <label key={e.id} className="mt-2 grid gap-1 text-xs text-zinc-400">{e.text ?? e.name}
            <input className="ui-input w-full" placeholder="Nom de variable (vide = fixe)" value={e.varName ?? ""}
              onChange={(ev) => {
                const varName = ev.target.value || undefined;
                const twin = all.find((x) => x.id !== e.id && varName && x.varName === varName);
                patch((x) => x.id === e.id, { varName, varValue: twin?.varValue }, "varname-" + e.id);
              }} />
          </label>
        ))}
      </details>
    </section>
  );
}

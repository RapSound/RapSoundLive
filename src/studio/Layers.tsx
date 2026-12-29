import { memo, useState } from "react";
import { Eye, EyeOff, Lock, Unlock, Copy, Trash2, ChevronDown, ChevronUp, Folder, FolderOpen, Link2 } from "lucide-react";
import type { El } from "../model/types";
import { deleteSelection, duplicateSelection, getState, patchEls, select, useScene, useStore, withGroup } from "../state/store";
import { Arrange, reorder } from "./Inspector";
import { cn } from "../utils/cn";
import { IconBtn } from "./ui";

const Row = memo(function Row({ el, active, indent, multi }: { el: El; active: boolean; indent: boolean; multi: boolean }) {
  return (
    <div className={cn("flex items-center border-b border-white/5", active && "bg-sky-500/15", indent && "pl-5")}>
      <button className={cn("min-h-11 min-w-0 flex-1 truncate px-2 text-left text-sm", el.hidden ? "text-zinc-600" : "text-zinc-200")}
        onClick={(ev) => {
          const sel = getState().selection;
          if (multi || ev.shiftKey) select(sel.includes(el.id) ? sel.filter((i) => i !== el.id) : [...sel, el.id]);
          else select([el.id]);
        }}>
        {el.sharedId && <Link2 size={12} className="mr-1 inline text-sky-400" />}
        {el.name || el.type}
      </button>
      <IconBtn label={el.hidden ? "Afficher" : "Masquer"} onClick={() => patchEls({ [el.id]: { hidden: !el.hidden } })}>{el.hidden ? <EyeOff size={16} /> : <Eye size={16} />}</IconBtn>
      <IconBtn label={el.locked ? "Déverrouiller" : "Verrouiller"} onClick={() => patchEls({ [el.id]: { locked: !el.locked } })}>{el.locked ? <Lock size={16} className="text-amber-300" /> : <Unlock size={16} className="text-zinc-600" />}</IconBtn>
    </div>
  );
});

export function Layers({ multi }: { multi: boolean }) {
  const sc = useScene();
  const selection = useStore((s) => s.selection);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const rows: React.ReactNode[] = [];
  const done = new Set<string>();
  for (const el of [...sc.elements].reverse()) {
    const g = el.groupId;
    if (!g) {
      rows.push(<Row key={el.id} el={el} active={selection.includes(el.id)} indent={false} multi={multi} />);
      continue;
    }
    if (done.has(g)) continue;
    done.add(g);
    const members = [...sc.elements].reverse().filter((e) => e.groupId === g);
    const open = !closed[g];
    const all = (patch: Partial<El>) => patchEls(Object.fromEntries(members.map((m) => [m.id, patch])));
    rows.push(
      <div key={g}>
        <div className={cn("flex items-center border-b border-white/5 bg-white/[.03]", members.every((m) => selection.includes(m.id)) && "bg-sky-500/15")}>
          <IconBtn label={open ? "Replier" : "Déplier"} onClick={() => setClosed({ ...closed, [g]: open })}>{open ? <FolderOpen size={16} /> : <Folder size={16} />}</IconBtn>
          <input className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-zinc-200 outline-none" value={el.groupName ?? "Groupe"} aria-label="Nom du groupe" onChange={(ev) => all({ groupName: ev.target.value })} onFocus={() => select(withGroup(el.id))} />
          <IconBtn label="Sélectionner le groupe" onClick={() => select(members.map((m) => m.id))}><span className="text-xs">{members.length}</span></IconBtn>
          <IconBtn label="Masquer le groupe" onClick={() => all({ hidden: !el.hidden })}>{el.hidden ? <EyeOff size={16} /> : <Eye size={16} />}</IconBtn>
          <IconBtn label="Verrouiller le groupe" onClick={() => all({ locked: !el.locked })}>{el.locked ? <Lock size={16} /> : <Unlock size={16} className="text-zinc-600" />}</IconBtn>
        </div>
        {open && members.map((m) => <Row key={m.id} el={m} active={selection.includes(m.id)} indent multi={multi} />)}
      </div>,
    );
  }
  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex justify-around border-b border-white/10 bg-zinc-900">
        <IconBtn label="Monter" disabled={!selection.length} onClick={() => reorder("up")}><ChevronUp size={18} /></IconBtn>
        <IconBtn label="Descendre" disabled={!selection.length} onClick={() => reorder("down")}><ChevronDown size={18} /></IconBtn>
        <IconBtn label="Dupliquer" disabled={!selection.length} onClick={duplicateSelection}><Copy size={18} /></IconBtn>
        <IconBtn label="Supprimer" disabled={!selection.length} onClick={deleteSelection}><Trash2 size={18} /></IconBtn>
      </div>
      {rows.length ? rows : <p className="p-4 text-sm text-zinc-500">Aucun calque dans cette scène.</p>}
      {selection.length > 0 && <Arrange />}
    </div>
  );
}

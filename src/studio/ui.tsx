import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "../utils/cn";
import { COLOR_TOKENS, TOKEN_LABEL, color } from "../model/theme";
import { useStore } from "../state/store";

export function IconBtn({ label, active, disabled, onClick, children, showLabel, className }: {
  label: string; active?: boolean; disabled?: boolean; onClick?: () => void; children: ReactNode; showLabel?: boolean; className?: string;
}) {
  return (
    <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick}
      className={cn("ui-btn flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 text-zinc-300", active && "bg-sky-500/20 text-sky-300", disabled && "opacity-30", className)}>
      {children}
      {showLabel && <span className="text-[10px] leading-none whitespace-nowrap">{label}</span>}
    </button>
  );
}

export const Btn = ({ children, onClick, primary, danger, disabled, className }: { children: ReactNode; onClick?: () => void; primary?: boolean; danger?: boolean; disabled?: boolean; className?: string }) => (
  <button type="button" onClick={onClick} disabled={disabled}
    className={cn("ui-btn flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-sm font-medium text-zinc-200 disabled:opacity-30",
      primary && "border-sky-400 bg-sky-500 text-slate-950", danger && "text-rose-300", className)}>
    {children}
  </button>
);

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2 border-b border-white/5 p-3">
    <h3 className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">{title}</h3>
    {children}
  </section>
);

export function Num({ label, value, onChange, min, max, step = 1, slider }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; slider?: boolean;
}) {
  const shown = Math.round(value * 100) / 100;
  const set = (s: string) => {
    let v = parseFloat(s);
    if (!isFinite(v)) return;
    if (min != null) v = Math.max(min, v);
    if (max != null) v = Math.min(max, v);
    onChange(v);
  };
  return (
    <label className="flex min-h-9 items-center gap-2 text-xs text-zinc-400">
      <span className="w-20 shrink-0">{label}</span>
      {slider && <input type="range" className="min-w-0 flex-1" min={min} max={max} step={step} value={shown} onChange={(e) => set(e.target.value)} />}
      <input type="number" inputMode="decimal" className={cn("ui-input", slider ? "w-16" : "min-w-0 flex-1")} step={step} value={shown} onChange={(e) => set(e.target.value)} />
    </label>
  );
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <label className="flex min-h-9 items-center gap-2 text-xs text-zinc-400">
      <span className="w-20 shrink-0">{label}</span>
      <select className="ui-input min-w-0 flex-1" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

export const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex min-h-9 items-center justify-between text-xs text-zinc-400">
    {label}
    <input type="checkbox" className="h-5 w-5 accent-sky-400" checked={value} onChange={(e) => onChange(e.target.checked)} />
  </label>
);

export function ColorField({ label, value, onChange, allowNone = true }: { label: string; value: string; onChange: (v: string) => void; allowNone?: boolean }) {
  const theme = useStore((s) => s.project.theme);
  const c = color(value, theme);
  return (
    <div className="space-y-1 text-xs text-zinc-400">
      <div className="flex items-center justify-between">
        <span>{label}</span>
        <input type="color" aria-label={label + " personnalisée"} className="h-8 w-12 rounded bg-transparent" value={/^#[0-9a-f]{6}$/i.test(c) ? c : "#000000"} onChange={(e) => onChange(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {COLOR_TOKENS.map((t) => (
          <button key={t} title={TOKEN_LABEL[t]} aria-label={TOKEN_LABEL[t]} onClick={() => onChange(t)} className={cn("h-7 w-7 rounded-full border border-white/20", value === t && "ring-2 ring-sky-400")} style={{ background: color(t, theme) }} />
        ))}
        {allowNone && <button title="Aucune" aria-label="Aucune couleur" onClick={() => onChange("transparent")} className={cn("h-7 w-7 rounded-full border border-white/20", value === "transparent" && "ring-2 ring-sky-400")} style={{ background: "linear-gradient(135deg,transparent 45%,#f43f5e 50%,transparent 55%)" }} />}
      </div>
    </div>
  );
}

export function FileButton({ accept, onFile, children, className }: { accept: string; onFile: (f: File) => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <Btn className={className} onClick={() => ref.current?.click()}>{children}</Btn>
      <input ref={ref} type="file" hidden accept={accept} onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    </>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ui-pop flex max-h-full w-full max-w-md flex-col rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/10 py-1 pr-2 pl-4">
          <h2 className="font-semibold text-zinc-100">{title}</h2>
          <IconBtn label="Fermer" onClick={onClose}><X size={20} /></IconBtn>
        </header>
        <div className="space-y-3 overflow-y-auto p-4 text-sm text-zinc-300">{children}</div>
      </div>
    </div>
  );
}

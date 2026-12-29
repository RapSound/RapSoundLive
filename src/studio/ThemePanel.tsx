import { useState } from "react";
import type { Theme } from "../model/types";
import { NEUTRAL_THEME, el, uid } from "../model/factory";
import { TOKEN_LABEL, analyseImage } from "../model/theme";
import { getState, toast, update, useStore } from "../state/store";
import { addAsset, assetUrl, importImage, loadFonts, useAssetVersion } from "../state/assets";
import { assetGet } from "../state/idb";
import { Btn, FileButton, Section, Select } from "./ui";

export function ThemePanel() {
  const theme = useStore((s) => s.project.theme);
  const ref = useStore((s) => s.project.referenceAsset);
  const fonts = useStore((s) => s.project.fonts);
  useAssetVersion();
  const [swatches, setSwatches] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Theme>, key?: string) => update((pr) => ({ ...pr, theme: { ...pr.theme, ...p } }), key);

  const analyse = async (assetId: string) => {
    const blob = await assetGet(assetId);
    if (!blob) return;
    const r = await analyseImage(blob);
    setSwatches(r.swatches);
    set(r.theme);
    toast("Palette extraite et appliquée à toutes les scènes (annulable).");
  };
  const backdrop = (opacity: number) => {
    if (!ref) return;
    update((p) => ({
      ...p,
      scenes: p.scenes.map((s) => {
        const rest = s.elements.filter((e) => e.sharedId !== "refbg");
        const at = rest.findIndex((e) => e.sharedId === "bg") + 1;
        const bg = el("image", { id: uid(), sharedId: "refbg", name: "Image de référence", src: "asset:" + ref, x: 0, y: 0, w: 1920, h: 1080, opacity, locked: true, focusY: 50 });
        return { ...s, elements: [...rest.slice(0, at), bg, ...rest.slice(at)] };
      }),
    }));
  };
  const fontOptions = [["Anton", "Anton"], ["Bebas Neue", "Bebas Neue"], ["Barlow Condensed", "Barlow Condensed"], ["Georgia", "Georgia"], ["Courier New", "Courier"], ["system-ui", "Système"], ...fonts.map((f) => [f.family, f.family] as const)] as const;

  return (
    <div>
      <Section title="Image de référence">
        {ref && assetUrl("asset:" + ref) && <img src={assetUrl("asset:" + ref)} alt="Référence" className="max-h-44 w-full rounded-lg object-contain" />}
        <FileButton accept="image/*" className="w-full" onFile={async (f) => {
          setBusy(true);
          try {
            const a = await importImage(f);
            update((p) => ({ ...p, referenceAsset: a.id }));
            await analyse(a.id);
          } catch (e) { toast((e as Error).message); }
          setBusy(false);
        }}>{busy ? "Analyse…" : ref ? "Changer d'image" : "Importer l'image de référence"}</FileButton>
        {ref && (
          <div className="grid gap-2">
            <Btn onClick={() => analyse(ref)}>Réappliquer sa palette</Btn>
            <Btn onClick={() => backdrop(1)}>Utiliser comme arrière-plan</Btn>
            <Btn onClick={() => backdrop(0.3)}>Utiliser en texture légère</Btn>
          </div>
        )}
        {swatches.length > 0 && (
          <>
            <p className="text-[11px] text-zinc-500">Couleurs détectées — touchez pour définir la couleur principale :</p>
            <div className="flex flex-wrap gap-1.5">{swatches.map((s) => <button key={s} aria-label={s} onClick={() => set({ primary: s })} className="h-8 w-8 rounded-full border border-white/20" style={{ background: s }} />)}</div>
          </>
        )}
        <p className="text-[11px] text-zinc-500">L'analyse automatique porte sur les couleurs et contrastes. Formes, motifs et typographie se composent ensuite avec les outils du studio.</p>
      </Section>
      <Section title="Palette du plateau">
        {(["bg", "surface", "primary", "secondary", "accent", "text", "muted"] as const).map((k) => (
          <label key={k} className="flex items-center justify-between text-xs text-zinc-300">
            {TOKEN_LABEL["$" + k]}
            <input type="color" className="h-9 w-16 bg-transparent" value={theme[k]} onChange={(e) => set({ [k]: e.target.value }, "theme" + k)} />
          </label>
        ))}
        <Btn className="w-full" onClick={() => set(NEUTRAL_THEME)}>Revenir au thème neutre</Btn>
      </Section>
      <Section title="Typographie">
        <Select label="Titres" value={theme.fontDisplay} options={fontOptions} onChange={(v) => set({ fontDisplay: v })} />
        <Select label="Courante" value={theme.fontBody} options={fontOptions} onChange={(v) => set({ fontBody: v })} />
        <FileButton accept=".woff,.woff2,.ttf,.otf" className="w-full" onFile={async (f) => {
          const family = f.name.replace(/\.\w+$/, "").replace(/["']/g, "").slice(0, 40);
          const assetId = await addAsset(f);
          update((p) => ({ ...p, fonts: [...p.fonts.filter((x) => x.family !== family), { family, assetId }] }));
          await loadFonts(getState().project);
          toast(`Police « ${family} » ajoutée.`);
        }}>Importer une police autorisée</FileButton>
      </Section>
    </div>
  );
}

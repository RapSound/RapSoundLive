import { Component, useEffect, useState, type ReactNode } from "react";
import { Studio } from "./studio/Studio";
import { PublicView } from "./public/PublicView";
import { boot } from "./state/store";

class Guard extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: "" };
  static getDerivedStateFromError(e: Error) { return { error: e.message }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-zinc-950 p-6 text-center text-zinc-300">
        <p className="font-semibold">Une erreur est survenue. Vos sauvegardes sont conservées.</p>
        <p className="text-xs text-zinc-500">{this.state.error}</p>
        <button className="rounded-lg bg-sky-500 px-4 py-3 font-medium text-slate-950" onClick={() => location.reload()}>Recharger</button>
      </div>
    );
  }
}

function StudioLoader() {
  const [state, setState] = useState<"loading" | "ready" | "nostorage">("loading");
  useEffect(() => {
    boot().then(() => setState("ready")).catch(() => setState("nostorage"));
  }, []);
  if (state === "loading") return <div className="flex h-dvh items-center justify-center bg-zinc-950 text-sm text-zinc-500">Chargement du studio…</div>;
  return (
    <>
      <Studio />
      {state === "nostorage" && <div className="fixed inset-x-0 top-0 z-[70] bg-rose-600 p-2 text-center text-xs text-white">Stockage indisponible (navigation privée ?) : la sauvegarde et la publication ne fonctionneront pas.</div>}
    </>
  );
}

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => setHash(location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return <Guard>{hash.startsWith("#plateau") ? <PublicView /> : <StudioLoader />}</Guard>;
}

import type { AudioEvent, SceneKey } from "../model/types";

export interface Artist { name: string; info: string; portrait: string; votes: number; percent: number }
export interface Ranked { name: string; score: number }
export interface LiveData {
  simulated: boolean;
  live: boolean; // un direct est en cours
  artistA: Artist;
  artistB: Artist;
  totalVotes: number;
  voteOpen: boolean;
  timer: number; // secondes restantes
  winner: { name: string; portrait: string; percent: number; label: string };
  ranking: Ranked[];
  top5: Ranked[];
  duels: number;
  chat: { user: string; text: string }[];
  notification: string;
  vars?: Record<string, string>; // variables de texte envoyées en direct
}

const blank = (): Artist => ({ name: "", info: "", portrait: "", votes: 0, percent: 0 });

/** Données réelles : vides tant que LIVE CONTROL n'a rien envoyé. */
export const emptyData = (): LiveData => ({
  simulated: false, live: false, artistA: blank(), artistB: blank(), totalVotes: 0, voteOpen: false, timer: 0,
  winner: { name: "", portrait: "", percent: 0, label: "" }, ranking: [], top5: [], duels: 0, chat: [], notification: "",
});

/** Données fictives de prévisualisation — jamais publiées ni renvoyées au direct. */
export function demoData(): LiveData {
  const ranking = ["DÉMO Kairos", "DÉMO Nova B", "DÉMO Sili", "DÉMO Vex", "DÉMO Amara", "DÉMO Zéphyr", "DÉMO Ilan", "DÉMO Mistral"]
    .map((name, i) => ({ name, score: 940 - i * 87 }));
  return {
    simulated: true, live: false,
    artistA: { name: "Démo Kairos", info: "Lyon · 3 victoires (fictif)", portrait: "", votes: 684, percent: 54 },
    artistB: { name: "Démo Nova B", info: "Marseille · 2 victoires (fictif)", portrait: "", votes: 582, percent: 46 },
    totalVotes: 1266, voteOpen: true, timer: 45,
    winner: { name: "Démo Kairos", portrait: "", percent: 54, label: "VICTOIRE" },
    ranking, top5: ranking.slice(0, 5), duels: 12,
    chat: [["fan_01", "quel flow !"], ["demo_lia", "Kairos direct"], ["sam_test", "Nova B mérite"], ["mc_demo", "la punchline 😮"], ["jade_x", "ça vote fort"], ["test_user", "énorme ce duel"]]
      .map(([user, text]) => ({ user, text })),
    notification: "Simulation : nouveau duel",
  };
}

const num = (v: unknown, d: number) => (typeof v === "number" && isFinite(v) ? v : d);
const str = (v: unknown, d: string) => (typeof v === "string" ? v.slice(0, 500) : d);

/** Fusion défensive d'un message partiel provenant de LIVE CONTROL. */
export function mergeData(cur: LiveData, p: Partial<LiveData>): LiveData {
  const artist = (a: Artist, b?: Partial<Artist>): Artist => b ? {
    name: str(b.name, a.name), info: str(b.info, a.info),
    portrait: typeof b.portrait === "string" ? b.portrait : a.portrait,
    votes: num(b.votes, a.votes), percent: num(b.percent, a.percent),
  } : a;
  const ranked = (v: unknown, d: Ranked[]) => Array.isArray(v) ? v.slice(0, 50).map((r) => ({ name: str(r?.name, "—"), score: num(r?.score, 0) })) : d;
  const artistA = artist(cur.artistA, p.artistA), artistB = artist(cur.artistB, p.artistB);
  const total = num(p.totalVotes, p.artistA?.votes != null || p.artistB?.votes != null ? artistA.votes + artistB.votes : cur.totalVotes);
  if (total > 0) {
    if (p.artistA?.votes != null && p.artistA.percent == null) artistA.percent = Math.round((artistA.votes / total) * 100);
    if (p.artistB?.votes != null && p.artistB.percent == null) artistB.percent = Math.round((artistB.votes / total) * 100);
  }
  return {
    simulated: false,
    vars: { ...cur.vars, ...Object.fromEntries(Object.entries(p.vars ?? {}).map(([k, v]) => [k, str(v, "")])) },
    live: typeof p.live === "boolean" ? p.live : cur.live,
    artistA, artistB, totalVotes: total,
    voteOpen: typeof p.voteOpen === "boolean" ? p.voteOpen : cur.voteOpen,
    timer: num(p.timer, cur.timer),
    winner: p.winner ? { ...cur.winner, ...p.winner } : cur.winner,
    ranking: ranked(p.ranking, cur.ranking),
    top5: ranked(p.top5 ?? p.ranking?.slice(0, 5), cur.top5),
    duels: num(p.duels, cur.duels),
    chat: Array.isArray(p.chat) ? p.chat.slice(-30).map((m) => ({ user: str(m?.user, ""), text: str(m?.text, "") })) : cur.chat,
    notification: str(p.notification, cur.notification),
  };
}

/** Résout une liaison « artistA.name ». */
export function read(d: LiveData, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], d);
}

export const fillText = (tpl: string, d: LiveData) =>
  tpl.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, p) => String(read(d, p) ?? ""));

export function detectEvents(a: LiveData, b: LiveData): AudioEvent[] {
  const ev: AudioEvent[] = [];
  if (!a.voteOpen && b.voteOpen) ev.push("voteStart");
  if (a.voteOpen && !b.voteOpen) {
    ev.push("voteEnd");
    if (b.totalVotes > 0 && b.artistA.votes === b.artistB.votes) ev.push("tie");
  }
  if (b.winner.name && a.winner.name !== b.winner.name) ev.push("victory");
  return ev;
}

export type BridgeMessage =
  | { type: "rapsound:data"; payload: Partial<LiveData> }
  | { type: "rapsound:scene"; scene: SceneKey | string }
  | { type: "rapsound:event"; name: AudioEvent }
  | { type: "rapsound:published"; mode: "now" | "next" | "deferred" }
  | { type: "rapsound:hello" };

export const CHANNEL = "rapsound-live";

/**
 * Passerelle vers RapSound LIVE CONTROL (lecture seule : le studio n'émet jamais de données de tournoi).
 * Sources : BroadcastChannel (même origine), postMessage (même origine), window.RapSoundLive, WebSocket optionnel.
 */
export function connectBridge(onMessage: (m: BridgeMessage) => void, ws?: string | null, onStatus?: (s: string) => void) {
  const valid = (m: unknown): m is BridgeMessage => !!m && typeof (m as BridgeMessage).type === "string" && (m as BridgeMessage).type.startsWith("rapsound:");
  const bc = "BroadcastChannel" in window ? new BroadcastChannel(CHANNEL) : null;
  if (bc) bc.onmessage = (e) => valid(e.data) && onMessage(e.data);
  const post = (e: MessageEvent) => e.origin === location.origin && valid(e.data) && onMessage(e.data);
  window.addEventListener("message", post);
  (window as unknown as { RapSoundLive: unknown }).RapSoundLive = {
    update: (payload: Partial<LiveData>) => onMessage({ type: "rapsound:data", payload }),
    scene: (scene: string) => onMessage({ type: "rapsound:scene", scene }),
    event: (name: AudioEvent) => onMessage({ type: "rapsound:event", name }),
  };
  let sock: WebSocket | null = null, closed = false, retry = 0;
  const openWs = () => {
    if (!ws || closed) return;
    try {
      sock = new WebSocket(ws);
    } catch { onStatus?.("Adresse WebSocket invalide"); return; }
    sock.onopen = () => onStatus?.("Connecté");
    sock.onmessage = (e) => { try { const m = JSON.parse(e.data); if (valid(m)) onMessage(m); } catch { /* message ignoré */ } };
    sock.onclose = () => { if (!closed) { onStatus?.("Reconnexion…"); retry = window.setTimeout(openWs, 2000); } };
  };
  openWs();
  return () => {
    closed = true;
    clearTimeout(retry);
    sock?.close();
    bc?.close();
    window.removeEventListener("message", post);
  };
}

export function broadcast(m: BridgeMessage) {
  if (!("BroadcastChannel" in window)) return;
  const bc = new BroadcastChannel(CHANNEL);
  bc.postMessage(m);
  bc.close();
}

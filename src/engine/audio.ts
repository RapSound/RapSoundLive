import type { AudioEvent, AudioTrack } from "../model/types";
import { assetGet } from "../state/idb";

let ctx: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();
const playing = new Set<AudioBufferSourceNode>();
let generation = 0;

export const audioContext = () => (ctx ??= new AudioContext());
export const unlockAudio = () => audioContext().resume();

export function decode(assetId: string) {
  let p = buffers.get(assetId);
  if (!p) {
    p = assetGet(assetId).then(async (b) => {
      if (!b) throw new Error("Fichier audio introuvable");
      return audioContext().decodeAudioData(await b.arrayBuffer());
    });
    p.catch(() => buffers.delete(assetId));
    buffers.set(assetId, p);
  }
  return p;
}

export function stopAudio() {
  generation++;
  playing.forEach((s) => { try { s.stop(); } catch { /* déjà arrêté */ } });
  playing.clear();
}

/** Lance une piste ; `from` = position (s) de la scène au moment du démarrage. */
async function playTrack(t: AudioTrack, from: number) {
  const gen = generation;
  const t0 = performance.now();
  const buf = await decode(t.assetId);
  if (gen !== generation) return;
  const ac = audioContext();
  const end = t.trimEnd > t.trimStart ? Math.min(t.trimEnd, buf.duration) : buf.duration;
  const len = end - t.trimStart;
  const pos = from + (performance.now() - t0) / 1000 - t.at;
  if (pos >= len) return;
  const skip = Math.max(0, pos);
  const when = ac.currentTime + Math.max(0, -pos);
  const src = ac.createBufferSource();
  const g = ac.createGain();
  src.buffer = buf;
  const begin = when - skip;
  g.gain.setValueAtTime(skip < t.fadeIn ? (t.volume * skip) / t.fadeIn : t.volume, when);
  if (skip < t.fadeIn) g.gain.linearRampToValueAtTime(t.volume, begin + t.fadeIn);
  if (t.fadeOut > 0) {
    g.gain.setValueAtTime(t.volume, Math.max(when, begin + len - t.fadeOut));
    g.gain.linearRampToValueAtTime(0, begin + len);
  }
  src.connect(g).connect(ac.destination);
  src.start(when, t.trimStart + skip, len - skip);
  playing.add(src);
  src.onended = () => playing.delete(src);
}

export function playScene(tracks: AudioTrack[], sceneId: string, from: number) {
  stopAudio();
  if (!tracks.some((t) => t.sceneId === sceneId && t.event === "none")) return;
  unlockAudio();
  tracks.filter((t) => t.sceneId === sceneId && t.event === "none").forEach((t) => playTrack(t, from).catch(() => {}));
}

export function fireEvent(tracks: AudioTrack[], ev: AudioEvent) {
  const list = tracks.filter((t) => t.event === ev);
  if (!list.length) return;
  unlockAudio();
  list.forEach((t) => playTrack({ ...t, at: 0 }, 0).catch(() => {}));
}

/** Petits sons originaux synthétisés (libres de droits), encodés en WAV. */
export function synth(kind: "impact" | "rise" | "chime"): Blob {
  const sr = 22050, dur = kind === "rise" ? 2 : kind === "chime" ? 1.6 : 1;
  const n = Math.floor(sr * dur);
  const view = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); view.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sr, true); view.setUint32(28, sr * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  w(36, "data"); view.setUint32(40, n * 2, true);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, p = t / dur;
    let v = 0;
    if (kind === "impact") {
      ph += (2 * Math.PI * (45 + 120 * Math.exp(-t * 18))) / sr;
      v = Math.sin(ph) * Math.exp(-t * 4) + (Math.random() * 2 - 1) * Math.exp(-t * 30) * 0.4;
    } else if (kind === "rise") {
      ph += (2 * Math.PI * (120 + 900 * p * p)) / sr;
      v = (Math.sin(ph) * 0.5 + (Math.random() * 2 - 1) * 0.25) * p * p;
    } else {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => {
        const s = t - k * 0.11;
        if (s > 0) v += Math.sin(2 * Math.PI * f * s) * Math.exp(-s * 3.5) * 0.3;
      });
    }
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * 0.8)) * 32767, true);
  }
  return new Blob([view.buffer], { type: "audio/wav" });
}

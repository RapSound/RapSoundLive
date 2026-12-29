export type ElType =
  | "rect" | "ellipse" | "line" | "polygon" | "star" | "path" | "ring" | "bar" | "chart"
  | "text" | "image" | "video" | "particles" | "waves" | "sweep" | "list" | "chat" | "timer" | "notification";

export type Ease = "linear" | "easeIn" | "easeOut" | "easeInOut" | "bounce" | "elastic" | "custom";
export type Bezier = [number, number, number, number];

export type AnimProp = "x" | "y" | "w" | "h" | "scale" | "rotation" | "opacity" | "color" | "blur" | "glow" | "visible";

export interface Keyframe {
  t: number;
  v: number | string;
  ease: Ease;
  bezier?: Bezier;
}

export type ClipType =
  | "appear" | "fadeIn" | "fadeOut" | "slideIn" | "slideOut" | "zoomIn" | "zoomOut" | "spin"
  | "bounce" | "shake" | "pulse" | "typewriter" | "scroll" | "reveal" | "flash" | "glitch";

export interface Clip {
  id: string;
  type: ClipType;
  start: number;
  duration: number;
  ease: Ease;
  bezier?: Bezier;
  dir: "left" | "right" | "up" | "down";
  amount: number; // intensité / distance relative (0..2)
  loop?: boolean;
}

export type MaskKind = "none" | "circle" | "hexagon" | "diamond" | "slant" | "arch" | "fadeBottom";

export interface El {
  id: string;
  type: ElType;
  name: string;
  x: number; y: number; w: number; h: number; // repère 1920×1080, x/y = coin haut-gauche
  rotation: number;
  opacity: number;
  fill: string; // couleur, hex ou jeton $primary
  fill2?: string; // second ton de dégradé
  gradientAngle: number;
  stroke: string;
  strokeWidth: number;
  radius: number;
  shadow: number;
  glow: number;
  halo: number;
  blur: number;
  brightness: number;
  contrast: number;
  saturate: number;
  grayscale: number;
  mask: MaskKind;
  blend?: "normal" | "screen" | "multiply" | "overlay";
  // texte
  text?: string;
  font?: string; // "$display" | "$body" | nom de police
  fontSize?: number;
  fontWeight?: number;
  letterSpacing?: number;
  lineHeight?: number;
  align?: "left" | "center" | "right";
  uppercase?: boolean;
  fit?: boolean; // réduit la taille si le texte dépasse
  textStroke?: number;
  varName?: string; // zone variable : garde la place du texte d'origine
  varValue?: string; // contenu de remplacement
  // image
  src?: string; // "asset:ID" ou liaison "{{artistA.portrait}}"
  objectFit?: "cover" | "contain";
  focusY?: number;
  // formes
  sides?: number;
  points?: string; // chemin personnalisé, repère 0..100
  thickness?: number;
  // données
  bind?: string; // chemin de donnée numérique pour barre/anneau
  rows?: number;
  // particules
  count?: number;
  speed?: number;
  size?: number;
  particle?: "dust" | "sparks" | "confetti" | "streaks";
  // organisation
  locked?: boolean;
  hidden?: boolean;
  groupId?: string;
  groupName?: string;
  sharedId?: string;
  // temps
  start: number;
  end: number | null;
  clips: Clip[];
  tracks: Partial<Record<AnimProp, Keyframe[]>>;
}

export type TransitionType =
  | "cut" | "fade" | "slide" | "zoom" | "mask" | "wipe" | "flash" | "light" | "particles" | "panels" | "morph";

export interface Transition {
  type: TransitionType;
  duration: number;
  speed: number;
  direction: "left" | "right" | "up" | "down";
  intensity: number;
  ease: Ease;
  bezier?: Bezier;
}

export type SceneKey = "intro" | "participants" | "duel" | "vote" | "winner" | "ranking" | "top5" | "outro";

export interface Scene {
  id: string;
  key?: SceneKey; // scènes obligatoires
  name: string;
  duration: number;
  transition: Transition;
  elements: El[];
}

export type AudioEvent = "none" | "artist" | "voteStart" | "voteEnd" | "tie" | "victory" | "ranking" | "top5";

export interface AudioTrack {
  id: string;
  name: string;
  assetId: string;
  length: number;
  volume: number;
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  sceneId: string | null;
  at: number;
  event: AudioEvent;
}

export interface Theme {
  bg: string; surface: string; primary: string; secondary: string; accent: string; text: string; muted: string;
  fontDisplay: string;
  fontBody: string;
}

export interface LibraryItem { id: string; name: string; elements: El[] }
export interface AnimPreset { id: string; name: string; clips: Clip[]; tracks: El["tracks"] }
export interface FontAsset { family: string; assetId: string }

export interface Project {
  version: 1;
  id: string;
  name: string;
  rev: number;
  theme: Theme;
  referenceAsset?: string;
  scenes: Scene[];
  audio: AudioTrack[];
  library: LibraryItem[];
  presets: AnimPreset[];
  fonts: FontAsset[];
}

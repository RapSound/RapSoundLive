import type { Theme, Transition, Ease } from "../model/types";

const CSS_EASE: Record<Ease, string> = {
  linear: "linear", easeIn: "cubic-bezier(.55,0,1,.45)", easeOut: "cubic-bezier(0,.55,.45,1)",
  easeInOut: "cubic-bezier(.65,0,.35,1)", bounce: "cubic-bezier(.34,1.56,.64,1)", elastic: "cubic-bezier(.5,1.8,.5,.8)", custom: "linear",
};

/** Transition entre deux calques de scène, via la Web Animations API (compositeur GPU). */
export function runTransition(
  tr: Transition, stage: HTMLElement, out: HTMLElement, inn: HTMLElement, theme: Theme,
): { done: Promise<void>; cancel: () => void } {
  const ms = (tr.duration / Math.max(0.1, tr.speed)) * 1000;
  const easing = tr.ease === "custom" && tr.bezier ? `cubic-bezier(${tr.bezier.join(",")})` : CSS_EASE[tr.ease];
  const opts: KeyframeAnimationOptions = { duration: ms, easing, fill: "both" };
  const anims: Animation[] = [];
  const extras: HTMLElement[] = [];
  const horizontal = tr.direction === "left" || tr.direction === "right";
  const sign = tr.direction === "left" || tr.direction === "up" ? 1 : -1;
  const move = (p: number) => (horizontal ? `translateX(${p}%)` : `translateY(${p}%)`);
  const a = (n: Element, k: Keyframe[], o: KeyframeAnimationOptions = opts) => anims.push(n.animate(k, o));
  const add = (css: Partial<CSSStyleDeclaration>) => {
    const d = document.createElement("div");
    Object.assign(d.style, { position: "absolute", left: "0", top: "0", width: "1920px", height: "1080px", pointerEvents: "none" }, css);
    stage.appendChild(d);
    extras.push(d);
    return d;
  };
  const swapAtHalf = () => {
    a(out, [{ opacity: 1 }, { opacity: 1, offset: 0.49 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }]);
    a(inn, [{ opacity: 0 }, { opacity: 0, offset: 0.49 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }]);
  };
  const I = tr.intensity;

  switch (tr.type) {
    case "cut": break;
    case "fade":
      a(out, [{ opacity: 1 }, { opacity: 0 }]); a(inn, [{ opacity: 0 }, { opacity: 1 }]); break;
    case "slide":
      a(out, [{ transform: move(0) }, { transform: move(-100 * sign) }]);
      a(inn, [{ transform: move(100 * sign) }, { transform: move(0) }]); break;
    case "zoom":
      a(out, [{ transform: "scale(1)", opacity: 1 }, { transform: `scale(${1 + 0.5 * I})`, opacity: 0 }]);
      a(inn, [{ transform: `scale(${1 - 0.3 * Math.min(2, I)})`, opacity: 0 }, { transform: "scale(1)", opacity: 1 }]); break;
    case "mask":
      a(inn, [{ clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(75% at 50% 50%)" }]); break;
    case "wipe": {
      const from = { left: "inset(0 0 0 100%)", right: "inset(0 100% 0 0)", up: "inset(100% 0 0 0)", down: "inset(0 0 100% 0)" }[tr.direction];
      a(inn, [{ clipPath: from }, { clipPath: "inset(0 0 0 0)" }]); break;
    }
    case "flash": {
      swapAtHalf();
      const f = add({ background: theme.accent });
      a(f, [{ opacity: 0 }, { opacity: Math.min(1, 0.75 * I), offset: 0.5 }, { opacity: 0 }]);
      break;
    }
    case "light": {
      a(out, [{ opacity: 1 }, { opacity: 0 }]); a(inn, [{ opacity: 0 }, { opacity: 1 }]);
      const beam = add({ background: `linear-gradient(${horizontal ? 100 : 180}deg, transparent 30%, ${theme.accent} 50%, transparent 70%)`, mixBlendMode: "screen", opacity: String(Math.min(1, 0.8 * I)) });
      a(beam, [{ transform: move(100 * sign) }, { transform: move(-100 * sign) }]); break;
    }
    case "particles": {
      a(out, [{ opacity: 1 }, { opacity: 0 }]); a(inn, [{ opacity: 0 }, { opacity: 1 }]);
      const n = Math.round(40 * Math.min(2, I));
      for (let i = 0; i < n; i++) {
        const s = 8 + ((i * 37) % 30);
        const p = add({ width: s + "px", height: s + "px", borderRadius: "50%", background: i % 2 ? theme.accent : theme.primary, left: ((i * 263) % 1920) + "px", top: ((i * 151) % 1080) + "px" });
        const ang = i * 2.4;
        a(p, [{ opacity: 0, transform: "translate(0,0) scale(.2)" }, { opacity: 1, offset: 0.4 }, { opacity: 0, transform: `translate(${Math.cos(ang) * 300 * I}px,${Math.sin(ang) * 300 * I}px) scale(1.5)` }]);
      }
      break;
    }
    case "panels": {
      swapAtHalf();
      for (let i = 0; i < 4; i++) {
        const p = add(horizontal
          ? { top: i * 270 + "px", height: "271px", background: i % 2 ? theme.surface : theme.primary }
          : { left: i * 480 + "px", width: "481px", background: i % 2 ? theme.surface : theme.primary });
        const stagger = i * 0.04;
        a(p, [{ transform: move(100 * sign * (horizontal ? 1 : 1.01)) }, { transform: move(0), offset: 0.38 + stagger }, { transform: move(0), offset: 0.52 + stagger }, { transform: move(-100 * sign) }]);
      }
      break;
    }
    case "morph":
      a(out, [{ transform: "scale(1) rotate(0)", opacity: 1, clipPath: "polygon(0 0,100% 0,100% 100%,0 100%)" }, { transform: `scale(${1 - 0.4 * Math.min(1.5, I)}) rotate(${-8 * I}deg)`, opacity: 0, clipPath: "polygon(50% 0,100% 50%,50% 100%,0 50%)" }]);
      a(inn, [{ opacity: 0, clipPath: "polygon(50% 0,100% 50%,50% 100%,0 50%)", transform: `rotate(${8 * I}deg)` }, { opacity: 1, clipPath: "polygon(-50% -50%,150% -50%,150% 150%,-50% 150%)", transform: "rotate(0)" }]);
      break;
  }

  let finished = false;
  const clean = () => {
    if (finished) return;
    finished = true;
    anims.forEach((x) => x.cancel());
    extras.forEach((x) => x.remove());
  };
  const done = (tr.type === "cut" || !anims.length ? Promise.resolve() : Promise.all(anims.map((x) => x.finished)).then(() => {}))
    .catch(() => {});
  return { done, cancel: clean };
}

import { memo, useEffect, useRef } from "react";
import type { El, Theme } from "../model/types";
import type { LiveData } from "../live/data";
import { applyFrame } from "../engine/animate";
import type { Clock } from "../engine/clock";
import { useAssetVersion } from "../state/assets";
import { ElementView, type NodeMap } from "./ElementView";

/** Composition 1920×1080 partagée par l'éditeur, la prévisualisation et le plateau public. */
export const Stage = memo(function Stage({ elements, theme, data, clock }: { elements: El[]; theme: Theme; data: LiveData; clock: Clock }) {
  const nodes = useRef<NodeMap>(new Map()).current;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const assetsV = useAssetVersion();
  useEffect(() => clock.subscribe(() => {
    nodes.forEach(({ node, el }) => applyFrame(node, el, clock.time, clock.design, themeRef.current));
  }), [clock, nodes]);
  return (
    <div data-stage style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, overflow: "hidden", background: theme.bg }}>
      {elements.map((el) => <ElementView key={el.id} el={el} theme={theme} data={data} clock={clock} nodes={nodes} assetsV={assetsV} />)}
    </div>
  );
});

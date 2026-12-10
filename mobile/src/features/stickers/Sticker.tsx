// One sticker with its rarity look (docs/design/stickers.md, rule 2), drawn in code over the art:
// grey = the plain white die-cut edge; blue = + a glint that sweeps over the sticker; yellow = + a pastel
// rainbow edge whose colours move around; orange = + a thicker rainbow edge and twinkling yellow sparkles.
// The edges and glint are tinted copies of the sticker itself, so they follow its shape on every platform.
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, type ImageSourcePropType, View } from "react-native";
import { vesselParts } from "../../art/manifest";
import type { Colour } from "../../services/stickers";
import { useReducedMotion } from "../../useReducedMotion";

/** Sticker art by `art_key`. Filled in when Codex's sticker art (#278) merges; until then the vessel stands in. */
export const STICKER_ART: Record<string, ImageSourcePropType> = {};
export const stickerSource = (artKey: string): ImageSourcePropType | null =>
  STICKER_ART[artKey] ?? (vesselParts as Record<string, { assembled?: ImageSourcePropType } | undefined>)[artKey]?.assembled ?? null;

/** The rarity box colours used around stickers (Shop odds, opening, tray, My stickers). */
export const BOX: Record<Colour, { bg: string; line: string }> = {
  grey: { bg: "#E9EDF1", line: "#8896A7" }, blue: { bg: "#E5EFF9", line: "#5684AA" },
  yellow: { bg: "#FBF2D5", line: "#B59736" }, orange: { bg: "#FCEBDD", line: "#C27030" },
};
const RAINBOW = ["#f4a6cb", "#f9c99c", "#f3e486", "#a8e6c3", "#92ccf2", "#bba7f0"];
const SPARKS: [number, number, number, number][] = [[2, 14, 0, 16], [86, 4, .5, 12], [94, 62, 1, 15], [6, 78, 1.4, 11], [60, 96, .8, 10]];

export function Sticker({ art, colour = "grey", size = 90, ghost = false, still }: { art: string; colour?: Colour; size?: number; ghost?: boolean; still?: boolean }) {
  const own = useReducedMotion();
  const reduced = still ?? own;
  const t = useRef(new Animated.Value(0)).current;
  const src = stickerSource(art);
  const fancy = !ghost && colour !== "grey";
  useEffect(() => {
    if (!fancy || reduced) { t.setValue(0); return; }
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [fancy, reduced]);
  if (!src) return <View style={{ width: size, height: size }} />;
  const img = { position: "absolute" as const, top: 0, left: 0, width: size, height: size };
  const ring = colour === "orange" ? 1.16 : 1.1;
  const rainbow = !ghost && (colour === "yellow" || colour === "orange");
  return <View style={{ width: size, height: size }} pointerEvents="none">
    {/* Rainbow edge: three pastel copies, a little bigger, cross-fading so the colours move around the outline. */}
    {rainbow && [0, 1, 2].map((i) => <Animated.Image key={i} source={src} resizeMode="contain" style={[img, { tintColor: RAINBOW[(i * 2) % RAINBOW.length],
      transform: [{ scale: ring }, { rotate: `${i * 4 - 4}deg` }],
      opacity: reduced ? (i === 0 ? 1 : 0) : t.interpolate({ inputRange: [0, .33, .66, 1], outputRange: [[1, .2, .2, 1], [.2, 1, .2, .2], [.2, .2, 1, .2]][i] }) }]} />)}
    {/* The white die-cut edge (the art has one; this keeps it even over the rainbow). */}
    <Image source={src} resizeMode="contain" style={[img, { tintColor: ghost ? "#16263F" : "#FFFFFF", opacity: ghost ? .09 : 1, transform: [{ scale: 1.05 }] }]} />
    {!ghost && <Image source={src} resizeMode="contain" style={img} accessibilityIgnoresInvertColors />}
    {/* Glint (blue and up): a white flash of the sticker's own shape that sweeps in and out. */}
    {fancy && !reduced && <Animated.Image source={src} resizeMode="contain" style={[img, { tintColor: "#FFFFFF",
      opacity: t.interpolate({ inputRange: [0, .45, .55, .7, 1], outputRange: [0, 0, .55, 0, 0] }),
      transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-size * .04, size * .04] }) }] }]} />}
    {colour === "orange" && !ghost && SPARKS.map(([x, y, d, w], i) => {
      const k = Math.max(.55, Math.min(1.3, size / 112)) * w;
      // Each sparkle twinkles in its own slot of the loop.
      const p = Math.max(.01, d / 2.4);
      const tw = reduced ? 1 : t.interpolate({ inputRange: [0, p, p + .15, p + .3, 1], outputRange: [0, 0, 1, 0, 0] });
      return <Animated.Text key={i} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, marginLeft: -k / 2, marginTop: -k / 2, fontSize: k, lineHeight: k * 1.1, color: "#FFD95A",
        textShadowColor: "rgba(255,200,60,.9)", textShadowRadius: 5, opacity: tw, transform: [{ scale: tw }] }}>✦</Animated.Text>;
    })}
  </View>;
}

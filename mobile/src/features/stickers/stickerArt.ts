// Sticker art from Codex's PR #278 (public/art/stickers), the gold coin and the city pack.
// Each city has six stickers with one fixed tier each (Roy, 2026-12-11); a missing drawing falls back to a vessel of the same name.
import type { ImageSourcePropType } from "react-native";
import { vesselParts } from "../../art/manifest";
import type { Colour } from "../../services/stickers";

export const STICKER_ART: Record<string, ImageSourcePropType> = {
  "beef-noodles": require("../../../../public/art/stickers/sticker-beef-noodles.webp"),
  "soup-dumplings": require("../../../../public/art/stickers/sticker-soup-dumplings.webp"),
  "pineapple-cake": require("../../../../public/art/stickers/sticker-pineapple-cake.webp"),
  "bubble-tea": require("../../../../public/art/stickers/sticker-bubble-tea.webp"),
  "sky-lantern": require("../../../../public/art/stickers/sticker-sky-lantern.webp"),
  "taipei-101": require("../../../../public/art/stickers/sticker-taipei-101.webp"),
  "egg-waffle": require("../../../../public/art/stickers/sticker-egg-waffle.webp"),
  "milk-tea": require("../../../../public/art/stickers/sticker-milk-tea.webp"),
  "har-gow": require("../../../../public/art/stickers/sticker-har-gow.webp"),
  "bolo-bun": require("../../../../public/art/stickers/sticker-bolo-bun.webp"),
  "harbour-ferry": require("../../../../public/art/stickers/sticker-harbour-ferry.webp"),
  "tram": require("../../../../public/art/stickers/sticker-tram.webp"),
  "almond-cookie": require("../../../../public/art/stickers/sticker-almond-cookie.webp"),
  "pork-chop-bun": require("../../../../public/art/stickers/sticker-pork-chop-bun.webp"),
  "rooster": require("../../../../public/art/stickers/sticker-rooster.webp"),
  "egg-tart": require("../../../../public/art/stickers/sticker-egg-tart.webp"),
  "pedicab": require("../../../../public/art/stickers/sticker-pedicab.webp"),
  "st-pauls": require("../../../../public/art/stickers/sticker-st-pauls.webp"),
  "kaya-toast": require("../../../../public/art/stickers/sticker-kaya-toast.webp"),
  "ice-kacang": require("../../../../public/art/stickers/sticker-ice-kacang.webp"),
  "chilli-crab": require("../../../../public/art/stickers/sticker-chilli-crab.webp"),
  "durian": require("../../../../public/art/stickers/sticker-durian.webp"),
  "orchid": require("../../../../public/art/stickers/sticker-orchid.webp"),
  "merlion": require("../../../../public/art/stickers/sticker-merlion.webp"),
};
export const stickerSource = (artKey: string): ImageSourcePropType | null =>
  STICKER_ART[artKey] ?? (vesselParts as Record<string, { assembled?: ImageSourcePropType } | undefined>)[artKey]?.assembled ?? null;

export const COIN = require("../../../../public/art/coins/coin-gold.webp");
export const BURST = require("../../../../public/art/fx/fx-light-burst.webp");
export const PAPER = require("../../../../public/art/textures/paper-letter.webp");
export const GEM = require("../../../../public/art/game/waypost-gem-blue.webp");

/** The city pack (Codex, #278): a body and a top strip on one 1024 canvas. Only Taipei is drawn so far;
 *  the other cities use it until Codex recolours them. */
export const PACK = {
  body: require("../../../../public/art/stickers/pack-taipei-body.webp"),
  strip: require("../../../../public/art/stickers/pack-taipei-strip.webp"),
};
/** Measured on the 1024 canvas (art manifest, pack "taipei"), as fractions. */
export const PACK_AT = {
  title: { x: 371 / 1024, y: 270 / 1024, w: 282 / 1024, h: 41 / 1024 },
  window: { x: 512 / 1024, y: 528 / 1024, r: 145 / 1024 },
  badge: { x: 617 / 1024, y: 649 / 1024, r: 51 / 1024 },
  label: { x: 383 / 1024, y: 730 / 1024, w: 250 / 1024, h: 58 / 1024 },
  bodyPivot: { x: 512 / 1024, y: 657 / 1024 },
  stripPivot: { x: 251 / 1024, y: 208 / 1024 },
};
/** Codex's opening keyframes (fractions of the canvas, degrees): shake and strip over 450 ms,
 *  then the body opens (300 ms) and falls away (1150 ms). Rows are [at, …values]. */
export const PACK_KF = {
  shake: [[0, 0], [.09, -3], [.18, 3], [.26, -1.6], [.34, 0], [1, 0]] as number[][],
  strip: [[0, 0, 0, 0, 1], [.26, 0, 0, 0, 1], [.48, .015, -.022, -8, 1], [.66, .045, -.11, -18, 1], [.85, .16, -.24, -40, .68], [1, .28, -.35, -64, 0]] as number[][],
  open: [[0, 0], [.68, .047], [1, .031]] as number[][],
  release: [[0, .031, 1], [.55, .031, 1], [.76, .1, .75], [1, .34, 0]] as number[][],
};
/** One column of a keyframe table as an Animated interpolation range. */
export const kf = (rows: number[][], col: number) => ({ inputRange: rows.map((r) => r[0]), outputRange: rows.map((r) => r[col]) });

/** The rarity box colours around stickers (Shop odds, opening, tray, My stickers). */
export const BOX: Record<Colour, { bg: string; line: string }> = {
  grey: { bg: "#E9EDF1", line: "#8896A7" }, blue: { bg: "#E5EFF9", line: "#5684AA" },
  yellow: { bg: "#FBF2D5", line: "#B59736" }, orange: { bg: "#FCEBDD", line: "#C27030" },
};
export const RAINBOW = ["#f4a6cb", "#f9c99c", "#f3e486", "#a8e6c3", "#92ccf2", "#bba7f0"];
/** Orange sparkles: [left %, top %, delay s, size px at a 112 px sticker]. */
export const SPARKS: [number, number, number, number][] = [[2, 14, 0, 16], [86, 4, .5, 12], [94, 62, 1, 15], [6, 78, 1.4, 11], [60, 96, .8, 10]];
export const SPARK_PATH = "M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0Z";

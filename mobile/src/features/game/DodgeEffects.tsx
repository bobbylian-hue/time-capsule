import React from "react";
import { Animated as RNAnimated, Image, Platform, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { gameArt, vesselParts } from "../../art/manifest";
import { crackOverlays } from "../../art/crackOverlays";
import type { VesselKind } from "../../components/Vessel";
import type { BallKind } from "../../services/game";
import { C, sans, serif } from "../../theme";
import { BOSS_SIZE, BOSS_Y, FLIGHT, GATE_CAP, GATE_EDGE, GATE_FADE, GATE_HALF, GATE_K, GATE_Y, gatePath, GROUND, LANES, type Attack, type FightFrame, type Flight, type Gate, type Pool, type Skill, type Tier } from "./dodgeFightRules";
import { fightHandPoint, RELEASE_ANGLE, RIG_CANVAS, RIG_FEET, RIG_WIDTH, throwPose, type FightRig } from "./fightRigs";
import { RestoreLightBurst } from "./RestoreResult";

type Scene = { width: number; height: number; motion: SharedValue<FightFrame>; reduced: boolean };
const lerp = (a: number, b: number, t: number) => {
  "worklet";
  return a + (b - a) * t;
};

export function FightShadow({ kind }: { kind: "boss" | "player" }) {
  const id = `fight-${kind}-shadow`;
  const opacity = kind === "boss" ? .16 : .2;
  return <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
    <Defs>
      <RadialGradient id={id} cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor={C.ink} stopOpacity={opacity} />
        <Stop offset=".42" stopColor={C.ink} stopOpacity={opacity * .72} />
        <Stop offset="1" stopColor={C.ink} stopOpacity={0} />
      </RadialGradient>
    </Defs>
    <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
  </Svg>;
}

function Glow({ warning = false }: { warning?: boolean }) {
  return <Svg width="100%" height="100%" viewBox="0 0 100 100">
    <Defs>
      <RadialGradient id={warning ? "bossGlow" : "heldGlow"} cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor={warning ? C.plum : "#FFF4D6"} stopOpacity={.92} />
        <Stop offset=".42" stopColor={warning ? C.plum : C.brass} stopOpacity={.55} />
        <Stop offset="1" stopColor={warning ? C.ink : C.brass} stopOpacity={0} />
      </RadialGradient>
    </Defs>
    <Circle cx={50} cy={50} r={50} fill={warning ? "url(#bossGlow)" : "url(#heldGlow)"} />
  </Svg>;
}

const PRAISE_COLORS = [C.wax, C.blue, "#9A7430"];
/** Elite colours, as in the demo: blue tier 1, yellow tier 2. The tint covers the vessel at 40%; the glow breathes behind it. */
export const ELITE = {
  1: { tint: "#468CD0", glow: "#57B5F6" },
  2: { tint: "#E7B72F", glow: "#FFD65C" },
} as const;

function Halo({ color, id }: { color: string; id: string }) {
  return <Svg width="100%" height="100%" viewBox="0 0 100 100">
    <Defs>
      <RadialGradient id={id} cx="50%" cy="50%" r="50%">
        <Stop offset=".35" stopColor={color} stopOpacity={.75} />
        <Stop offset=".62" stopColor={color} stopOpacity={.32} />
        <Stop offset="1" stopColor={color} stopOpacity={0} />
      </RadialGradient>
    </Defs>
    <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
  </Svg>;
}

/** The shield skill: a glass bubble around the elite that flashes when hit and pops when broken. */
function ShieldBubble({ id }: { id: string }) {
  return <Svg width="100%" height="100%" viewBox="0 0 100 100">
    <Defs>
      <RadialGradient id={id} cx="30%" cy="25%" r="80%">
        <Stop offset="0" stopColor="#F7FDFF" stopOpacity={.75} />
        <Stop offset=".25" stopColor="#B9E8FF" stopOpacity={.18} />
        <Stop offset=".85" stopColor="#67C5FA" stopOpacity={.16} />
        <Stop offset="1" stopColor="#6ABBEB" stopOpacity={.55} />
      </RadialGradient>
    </Defs>
    <Circle cx={50} cy={50} r={47} fill={`url(#${id})`} stroke="#CFF7FF" strokeWidth={1.6} />
  </Svg>;
}

/** One enemy on the field: the capsule (a named vessel) or a troop such as the Wax Crab. `at` places it (stage fractions);
 * the capsule of a fight without troops keeps DF3's spot and size. Only the enemy the last ball hit shakes and shows the
 * damage and praise. A troop that falls fades away; the capsule stays, clean, until the fight ends. */
const CLASSIC = { x: .5, y: BOSS_Y, size: BOSS_SIZE };
export function FightBoss({ width, height, motion, reduced, vessel, troop, at = CLASSIC, struck = true, diedAt = null,
  tier = 0, skills = [], shield = 0, shieldHitAt = -10, health, warning, damage, praise, burst, finishTime }: Scene & {
  vessel: string; troop?: { body: number; crack: number }; at?: { x: number; y: number; size: number }; struck?: boolean; diedAt?: number | null;
  /** Elites (F2): tier colour, skills that show on the vessel, the shield left, and when the shield last took a hit. */
  tier?: Tier; skills?: readonly Skill[]; shield?: number; shieldHitAt?: number;
  health: number; warning: Attack | null; damage: number; praise: { text: string; index: number } | null;
  burst?: RNAnimated.Value; finishTime: SharedValue<number>;
}) {
  const size = width * at.size;
  const source = troop?.body ?? vesselParts[vessel as VesselKind]?.assembled;
  const cracks = troop ? troop.crack : crackOverlays[vessel];
  const left = width * at.x - size / 2;
  // DF3's lone capsule keeps its exact spots; placed enemies measure from their own art, so the shadow sits at the feet.
  const classic = at === CLASSIC;
  const shadowTop = classic ? height * (BOSS_Y + .1025) : height * at.y + size * .34;
  const textTop = classic ? height * (BOSS_Y + .13) : height * at.y + size * .5 + 12;
  const fade = useAnimatedStyle(() => ({
    opacity: diedAt === null || !troop ? 1 : Math.max(0, 1 - (motion.value.now + finishTime.value - diedAt) / .45),
  }));
  const pose = useAnimatedStyle(() => {
    const { now, hitAt } = motion.value;
    const hit = struck ? now - hitAt : 1;
    const shakes = hit < .25 ? Math.sin(hit * 120) * (1 - hit / .25) * width * .015 : 0;
    const preparing = warning && now < warning.at + warning.warning;
    return { transform: [
      { translateX: reduced ? 0 : shakes },
      { translateY: reduced ? 0 : Math.sin(now * 2.2) * height * .008 },
      { scale: !reduced && preparing ? 1 + .03 * Math.sin(now * 18) : 1 },
    ] };
  });
  const glow = useAnimatedStyle(() => {
    const now = motion.value.now;
    const preparing = warning && now < warning.at + warning.warning;
    return { opacity: preparing ? (reduced ? .65 : .55 + .45 * Math.sin(now * 18)) : 0 };
  });
  const dust = useAnimatedStyle(() => {
    const progress = Math.min(1, (motion.value.now + finishTime.value - motion.value.hitAt) / .5);
    return { opacity: 1 - progress, transform: [{ scale: .7 + progress * .6 }] };
  });
  const floating = useAnimatedStyle(() => {
    const progress = Math.min(1, (motion.value.now + finishTime.value - motion.value.hitAt) / .7);
    return { opacity: Math.min(1, (1 - progress) / .3), transform: [{ translateY: reduced ? 0 : -progress * height * .06 }] };
  });
  const word = useAnimatedStyle(() => {
    const progress = Math.min(1, (motion.value.now + finishTime.value - motion.value.hitAt) / .85);
    const pop = progress < .12 ? lerp(.6, 1.15, progress / .12) : progress < .22 ? lerp(1.15, 1, (progress - .12) / .1) : 1;
    return {
      opacity: progress < .08 ? progress / .08 : Math.min(1, (1 - progress) / .3),
      transform: reduced ? [] : [{ translateY: -progress * height * .05 }, { scale: pop }],
    };
  });
  const darken = Platform.OS === "web"
    ? ({ filter: "saturate(.55) brightness(.8)" } as object) : { tintColor: C.ink, opacity: .3 };
  const shadowWidth = size * .83;
  const colors = tier ? ELITE[tier] : null;
  const haste = skills.includes("haste");
  // The elite glow breathes over 3 s each way; Reduce Motion keeps it still.
  const halo = useAnimatedStyle(() => {
    const k = reduced ? .5 : .5 - .5 * Math.cos(motion.value.now * Math.PI / 3);
    return { opacity: .55 + .35 * k, transform: [{ scale: 1.02 + .1 * k }] };
  });
  // On the web the glow hugs the vessel's outline as in the demo (4 px to 9 px); phones use the soft halo behind it.
  const outline = useAnimatedStyle(() => {
    if (!colors || Platform.OS !== "web") return {};
    const k = reduced ? .4 : .5 - .5 * Math.cos(motion.value.now * Math.PI / 3);
    const px = 4 + 5 * k;
    return { filter: `drop-shadow(0 0 ${px.toFixed(1)}px ${colors.glow}) drop-shadow(0 0 ${(px / 2).toFixed(1)}px ${colors.glow})` } as object;
  });
  // Haste: three short speed lines trailing on the left, drifting a little. Kept quiet on purpose (Roy, 2026-12-04).
  const streaks = useAnimatedStyle(() => {
    const k = reduced ? 0 : (motion.value.now * 2.4) % 1;
    return { opacity: .75 - .35 * k, transform: [{ translateX: -k * size * .06 }] };
  });
  const bubble = useAnimatedStyle(() => {
    const t = motion.value.now - shieldHitAt;
    const flash = t >= 0 && t < .3 ? 1 - t / .3 : 0;
    return { opacity: .85 + .15 * flash, transform: [{ scale: reduced ? 1 : 1 + .05 * flash }] };
  });
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
    <View style={{ position: "absolute", left: width * at.x - shadowWidth / 2, width: shadowWidth, height: height * .045, top: shadowTop }}>
      <FightShadow kind="boss" />
    </View>
    <View style={{ position: "absolute", top: height * at.y - size / 2, left, width: size, height: size, alignItems: "center" }}>
      {!reduced && burst && <RestoreLightBurst size={size} burst={burst} />}
      <Animated.View style={[{ width: size, height: size }, pose]}>
        {colors && Platform.OS !== "web" && <Animated.View style={[{ position: "absolute", top: "-14%", left: "-14%", width: "128%", height: "128%" }, halo]}>
          <Halo color={colors.glow} id={`halo-${tier}-${Math.round(at.x * 100)}`} /></Animated.View>}
        <Animated.View style={[{ position: "absolute", top: "-10%", left: "-10%", width: "120%", height: "120%" }, glow]}><Glow warning /></Animated.View>
        {haste && <Animated.View style={[StyleSheet.absoluteFill, streaks]}>
          {[[.34, .16], [.5, .24], [.66, .16]].map(([top, long]) => <View key={top} style={[styles.streak,
            { top: size * top, left: size * (.22 - long), width: size * long, height: Math.max(3, size * .025) }]} />)}
        </Animated.View>}
        {source && <Animated.View style={[StyleSheet.absoluteFill, outline]}><Image source={source} style={styles.layer} resizeMode="contain" /></Animated.View>}
        {colors && source && <Image source={source} style={[styles.layer, { tintColor: colors.tint, opacity: .4 }]} resizeMode="contain" />}
        <View style={[StyleSheet.absoluteFill, { opacity: health }]}>
          {source && <Image source={source} style={[styles.layer, darken]} resizeMode="contain" />}
          {cracks && <Image source={cracks} style={styles.layer} resizeMode="contain" />}
        </View>
        {/* Only the enemy the ball hit shows the dust puff. */}
        {!reduced && struck && <Animated.Image source={gameArt.hitDust} style={[styles.layer, dust]} resizeMode="contain" />}
        {shield > 0 && <Animated.View style={[{ position: "absolute", top: "2%", left: "2%", width: "96%", height: "96%" }, bubble]}>
          <ShieldBubble id={`bubble-${Math.round(at.x * 100)}`} /></Animated.View>}
      </Animated.View>
    </View>
    {struck && damage > 0 && <Animated.Text style={[styles.damage, { top: height * (at.y - .02), left: left - width * .5 + size / 2 }, floating]}>−{damage}</Animated.Text>}
    {struck && praise && <Animated.Text allowFontScaling={false} style={[styles.praise, { top: textTop,
      left: left - width * .5 + size / 2, color: PRAISE_COLORS[praise.index % 3] }, word]}>{praise.text}</Animated.Text>}
  </Animated.View>;
}

type BallScene = Scene & { figure: FightRig };
const ballSize = (width: number) => width * .085;
/** The ball in the hand before it's thrown is 20% smaller than the flying ball (Roy, 2026-11-20). */
const HELD_SCALE = .8;

/** A point on the rig (1024 canvas) placed on the stage, for a figure at lane position x and jump height. */
function rigAt(width: number, height: number, x: number, jump: number, point: readonly [number, number]) {
  "worklet";
  const scale = width * RIG_WIDTH / RIG_CANVAS;
  return [x * width + (point[0] - RIG_CANVAS / 2) * scale,
    height * (GROUND - jump * .17) + (point[1] - RIG_FEET) * scale] as const;
}
/** Where the ball sits in the cock pose, and where it leaves the hand on release. */
function heldPoint(figure: FightRig) {
  return figure.throw ? figure.throw[0].ball : fightHandPoint(figure.hand, RELEASE_ANGLE);
}
function releasePoint(figure: FightRig) {
  return figure.throw ? figure.throw[1].ball : fightHandPoint(figure.hand, RELEASE_ANGLE);
}

/** The next ball shows in the hand only during the cock pose, just before it flies. */
export function HeldBall({ width, height, motion, figure, ball }: BallScene & { ball: BallKind }) {
  const size = ballSize(width) * HELD_SCALE;
  const point = heldPoint(figure);
  const style = useAnimatedStyle(() => {
    const { now, x, jump, throwAt, nextThrowAt } = motion.value;
    const [handX, handY] = rigAt(width, height, x, jump, point);
    return {
      opacity: throwPose(now, throwAt, nextThrowAt) === 0 ? 1 : 0,
      transform: [{ translateX: handX - size / 2 }, { translateY: handY - size / 2 }],
    };
  });
  return <Animated.Image pointerEvents="none" source={gameArt.ball[ball]} resizeMode="contain"
    style={[{ position: "absolute", left: 0, top: 0, width: size, height: size }, style]} />;
}

function InFlight({ width, height, motion, reduced, figure, flight, delay = 0 }: BallScene & { flight: Flight; delay?: number }) {
  const size = ballSize(width);
  const point = releasePoint(figure);
  const style = useAnimatedStyle(() => {
    const age = motion.value.now - flight.at - delay;
    const k = Math.max(0, Math.min(1, age / FLIGHT));
    const [startX, startY] = rigAt(width, height, flight.x, 0, point);
    let x: number, y: number;
    const split = flight.split;
    if (split) {
      // A copy from a gate flies on from the glass to its own target, bowing out sideways so the copies fan apart.
      const u = Math.max(0, Math.min(1, (k - GATE_K) / (1 - GATE_K)));
      x = lerp(split.x * width, flight.tx * width, 1 - (1 - u) * (1 - u)) + split.bow * Math.sin(Math.PI * u) * width;
      y = lerp(split.y * height, flight.ty * height, u) - Math.sin(Math.PI * u) * height * .07;
    } else {
      // A homing ball leaves straight and bends late.
      x = lerp(startX, width * flight.tx, flight.homed ? k * k : k);
      y = lerp(startY, height * flight.ty, k) - Math.sin(Math.PI * k) * height * .16;
    }
    return {
      // A ball with no one in its lane flies on and fades out as it lands.
      opacity: (age < 0 || (split && k < GATE_K) ? 0 : delay === 0 ? 1 : .36 - delay * 1.6) * (flight.target === null ? Math.min(1, (1 - k) / .25) : 1),
      transform: [
        { translateX: x - size / 2 },
        { translateY: y - size / 2 },
        { scale: lerp(1, .42, k ** .8) },
        { rotate: `${reduced ? 0 : k * 720}deg` },
      ],
    };
  });
  return <Animated.Image source={gameArt.ball[flight.ball]} resizeMode="contain" style={[{ position: "absolute", width: size, height: size }, style]} />;
}

export function PlayerThrow(props: BallScene & { flight: Flight }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {!props.reduced && [.15, .1, .05].map((delay) => <InFlight key={delay} {...props} delay={delay} />)}
    <InFlight {...props} />
  </View>;
}

function AimedShot({ width, height, motion, reduced, attack, lane, warn }: Scene & { attack: Attack; lane: number; warn: string | null }) {
  const x = LANES[lane];
  const ringWidth = width * .26;
  const ringHeight = ringWidth / 2.6;
  const orbSize = width * .09;
  const orbBox = orbSize * 2;
  const triple = attack.kind === "triple";
  const reticle = useAnimatedStyle(() => ({
    opacity: motion.value.now < attack.at + attack.warning ? 1 : .7,
    transform: [{ scale: reduced ? 1 : 1 + (triple ? .1 : .06) * Math.sin(motion.value.now * (triple ? 22 : 16)) }],
  }));
  const orb = useAnimatedStyle(() => {
    const k = Math.max(0, Math.min(1, (motion.value.now - attack.at - attack.warning) / attack.travel));
    return {
      opacity: k > 0 ? 1 : 0,
      transform: [
        { translateX: width * lerp(attack.fromX ?? .5, x, k) - orbBox / 2 },
        { translateY: lerp(height * (attack.fromY ?? BOSS_Y), height * GROUND - width * .14, k) - Math.sin(k * Math.PI) * height * .06 - orbBox / 2 },
        { scale: lerp(.6, 1.9, k * k) },
      ],
    };
  });
  return <>
    <Animated.View style={[{ position: "absolute", top: height * GROUND - ringHeight / 2,
      left: width * x - ringWidth / 2, width: ringWidth, height: ringHeight }, reticle]}>
      <Svg width={ringWidth} height={ringHeight}>
        <Ellipse cx={ringWidth / 2} cy={ringHeight / 2} rx={ringWidth / 2 - 2} ry={ringHeight / 2 - 2}
          fill={triple ? "rgba(163,54,79,.3)" : "rgba(163,54,79,.18)"} stroke={C.wax} strokeWidth={triple ? 3.5 : 2.5} strokeDasharray="5 4" />
      </Svg>
      {warn && <View style={styles.warnRow}><Text allowFontScaling={false} numberOfLines={1} style={[styles.warning, { backgroundColor: C.wax }]}>{warn}</Text></View>}
    </Animated.View>
    <Animated.View style={[{ position: "absolute", width: orbBox, height: orbBox }, orb]}>
      {attack.bounce
        // A ball the −1 glass bounced back: your own ball, dulled, coming down at you.
        ? <Image source={gameArt.ball[attack.bounce]} resizeMode="contain" style={[{ position: "absolute", left: orbBox / 4, top: orbBox / 4, width: orbBox / 2, height: orbBox / 2 },
          Platform.OS === "web" ? ({ filter: "grayscale(1) brightness(.8)" } as object) : { opacity: .85 }]} />
        : <ShotOrb size={orbSize} />}
    </Animated.View>
  </>;
}

/** The capsule's shot, as in the demo: a glossy plum orb lit from the top left, a navy edge and a soft plum glow. */
function ShotOrb({ size }: { size: number }) {
  const box = size * 2, c = box / 2, r = size / 2;
  return <Svg width={box} height={box}>
    <Defs>
      <RadialGradient id="shotGlow" cx="50%" cy="50%" r="50%">
        <Stop offset=".4" stopColor={C.plum} stopOpacity={.5} />
        <Stop offset="1" stopColor={C.plum} stopOpacity={0} />
      </RadialGradient>
      <RadialGradient id="shotBody" cx="35%" cy="35%" r="92%" fx="35%" fy="35%">
        <Stop offset="0" stopColor="#8C5B8F" />
        <Stop offset=".45" stopColor="#3B1E3D" />
        <Stop offset=".7" stopColor={C.ink} />
        <Stop offset="1" stopColor={C.ink} />
      </RadialGradient>
    </Defs>
    <Circle cx={c} cy={c} r={c} fill="url(#shotGlow)" />
    <Circle cx={c} cy={c} r={r} fill="url(#shotBody)" stroke="rgba(22,38,63,.6)" strokeWidth={2} />
  </Svg>;
}

/** The demo's jump warning: a striped band across the ground at the player's feet, shown for the whole wave. */
function JumpBand({ width, height, motion, reduced, warn }: Scene & { warn: string }) {
  const pulse = useAnimatedStyle(() => ({ opacity: reduced ? 1 : .75 + .25 * Math.sin(motion.value.now * 16) }));
  return <Animated.View style={[{ position: "absolute", top: height * (GROUND - .055), height: height * .11, width, alignItems: "center",
    justifyContent: "center", borderColor: "rgba(22,38,63,.55)", borderStyle: "dashed", borderTopWidth: 2, borderBottomWidth: 2 }, pulse]}>
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs><Pattern id="jumpStripe" patternUnits="userSpaceOnUse" width={20} height={20} patternTransform="rotate(45)">
        <Rect width={20} height={20} fill="rgba(22,38,63,.08)" /><Rect width={10} height={20} fill="rgba(22,38,63,.22)" />
      </Pattern></Defs>
      <Rect width="100%" height="100%" fill="url(#jumpStripe)" />
    </Svg>
    <Text allowFontScaling={false} numberOfLines={1} style={[styles.warning, styles.bandText]}>{warn}</Text>
  </Animated.View>;
}

// The spike art (1536 wide): the ground line is row ~632 and the spikes fill rows 470–645.
const SPIKE_CANVAS = 1536, SPIKE_GROUND = 632, SPIKE_TOP = 470, SPIKE_BASE = 645, SPIKE_SPAN = 1.06;
const SPIKE_UP = .12, SPIKE_HOLD = .2, SPIKE_DOWN = .18;

/**
 * The jump attack's hit: spikes burst up from the ground across the stage at the player's feet, hold, then sink.
 * Nothing shows on the ground during the warning (Roy removed the crack). `hitAt` is the coming hit while a
 * jump attack is on; afterwards the frame's spikeAt carries the last hit.
 */
export function JumpSpikes({ width, height, motion, reduced, hitAt }: Scene & { hitAt: number | null }) {
  const span = width * SPIKE_SPAN;
  const scale = span / SPIKE_CANVAS;
  const tall = (SPIKE_BASE - SPIKE_TOP) * scale;
  const top = height * GROUND - (SPIKE_GROUND - SPIKE_TOP) * scale;
  const style = useAnimatedStyle(() => {
    const { now, spikeAt } = motion.value;
    let rise = 0;
    if (hitAt !== null) rise = Math.max(0, Math.min(1, (now - (hitAt - SPIKE_UP)) / SPIKE_UP));
    else {
      const since = now - spikeAt;
      rise = since < SPIKE_HOLD ? 1 : Math.max(0, 1 - (since - SPIKE_HOLD) / SPIKE_DOWN);
    }
    if (reduced) rise = rise > 0 ? 1 : 0;
    return { opacity: rise > 0 ? 1 : 0, transform: [{ translateY: (1 - rise) * tall }] };
  });
  return <View pointerEvents="none" style={{ position: "absolute", left: (width - span) / 2, top, width: span, height: tall, overflow: "hidden" }}>
    <Animated.Image source={gameArt.jumpSpikes} resizeMode="stretch"
      style={[{ position: "absolute", left: 0, top: -SPIKE_TOP * scale, width: span, height: span * 1024 / SPIKE_CANVAS }, style]} />
  </View>;
}

/** The poison skill: a dashed green patch warns on a lane, then a pool stays there and hurts while you stand in it. */
export function PoisonPool({ width, height, motion, reduced, pool }: Scene & { pool: Pool }) {
  const w = width * .25, h = w / 2.5;
  const look = useAnimatedStyle(() => {
    const now = motion.value.now;
    const live = now >= pool.at;
    const fadeOut = Math.min(1, (pool.end - now) / .3);
    return { opacity: (live ? 1 : .55 + (reduced ? 0 : .3 * Math.sin(now * 14))) * Math.max(0, fadeOut) };
  });
  const active = useAnimatedStyle(() => ({ opacity: motion.value.now >= pool.at ? 1 : 0 }));
  const id = `pool-${pool.lane}-${Math.round(pool.warnAt * 100)}`;
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: width * LANES[pool.lane] - w / 2, top: height * GROUND - h / 2, width: w, height: h }, look]}>
    <Svg width={w} height={h}>
      <Ellipse cx={w / 2} cy={h / 2} rx={w / 2 - 2} ry={h / 2 - 2} fill="rgba(118,186,105,.3)" stroke="#225F42" strokeWidth={2} strokeDasharray="5 4" />
    </Svg>
    <Animated.View style={[StyleSheet.absoluteFill, active]}>
      <Svg width={w} height={h}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#2F8B48" stopOpacity={1} />
            <Stop offset=".57" stopColor="#75CC69" stopOpacity={.67} />
            <Stop offset="1" stopColor="#249253" stopOpacity={.1} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  </Animated.View>;
}

/** Gates follow the arcade look Roy picked (2026-12-04): two dark posts hold a glowing field of light between them, like
 * a force field. The field has no frame: it is pale in the middle, coloured at its edges and glows outward. The posts
 * are taller than the field and clamp its ends with a lip above and below. The label is white with a thick dark
 * outline. ×3 is cyan, ×2 gold and −1 plum. The arrow on each post shows which way the ball goes: up through a bonus
 * gate, back down at you from the −1. */
const GATE_LOOK = {
  x3: { core: "#F2FDFF", edge: "#5CD3F2", deep: "#2A9CC6", glow: "rgba(80,205,255,.85)", arrow: "#8BEBFF", ring: "#D2F6FF", rim: "#2A8FC0" },
  x2: { core: "#FFFBE6", edge: "#F7CB4D", deep: "#D99A1E", glow: "rgba(255,196,64,.8)", arrow: "#FFB347", ring: "#FFE6A0", rim: "#B8862F" },
  minus: { core: "#FCE6EE", edge: "#D2648D", deep: "#9C3560", glow: "rgba(200,80,125,.7)", arrow: "#FF92B4", ring: "#F2BCD0", rim: "#6E2B3F" },
} as const;
const GATE_POST = { light: "#5A4C45", mid: "#3D332E", dark: "#2A2320", line: "#1A1513" };
export const GATE_LABEL = { x2: "×2", x3: "×3", minus: "−1" } as const;

/** A gate: a field of light between two posts, bouncing like Pong across the front row. Only the field counts: a ball
 * through it sets off a ring, a flash and sparks (a plum ring and a crack for −1); a ball on a post throws a small
 * spark off that post. Under Reduce Motion the burst is one still flash that fades. */
export function FightGate({ width, height, motion, reduced, kind, start, usedAt, clinkAt = null, clinkSide = 1 }: Scene & Gate) {
  // Plain values, not the engine's gate object: a phone's animation thread keeps its own copy of what it reads.
  const gate: Gate = { kind, start, usedAt };
  const minus = kind === "minus";
  const w = width * GATE_HALF * 2, h = w / 1.5, cap = width * GATE_CAP, whole = w + cap * 2;
  const look = GATE_LOOK[kind];
  // Light core with a darker edge, so the burst reads on a pale park and on a dark sky alike.
  const { ring, rim } = look;
  const id = `gate-${Math.round(start * 1000)}`;
  // The whole gate rides the Pong path; what's inside it squashes, pops and fades on its own.
  const ride = useAnimatedStyle(() => {
    const { x } = gatePath(gate, motion.value.now);
    const edge = Math.max(0, Math.min(1, (x + GATE_EDGE) / (1.6 * GATE_EDGE), (1 + GATE_EDGE - x) / (1.6 * GATE_EDGE)));
    return { opacity: gate.usedAt === null ? edge : 1, transform: [{ translateX: x * width - whole / 2 }] };
  });
  const body = useAnimatedStyle(() => {
    const now = motion.value.now;
    const { since } = gatePath(gate, now);
    const q = reduced || since > .16 ? 0 : 1 - since / .16;
    const used = gate.usedAt === null ? -1 : (now - gate.usedAt) / GATE_FADE;
    const pop = used < 0 || reduced ? 1 : minus ? 1 + .2 * used : used < .3 ? 1 + .22 * used / .3 : 1.22 - .22 * (used - .3) / .7;
    const squashY = used >= 0 && minus && !reduced ? 1 - .3 * used : 1 + .1 * q;
    return {
      opacity: used >= 0 ? Math.max(0, 1 - used * used) : 1,
      transform: [{ scaleX: (1 - .12 * q) * pop }, { scaleY: squashY * (used >= 0 && !minus ? pop : 1) }],
    };
  });
  // The glass breathes while it slides, and blazes for a moment when a ball goes through.
  const glow = useAnimatedStyle(() => {
    const now = motion.value.now;
    const used = gate.usedAt === null ? -1 : (now - gate.usedAt) / GATE_FADE;
    if (used >= 0) return { opacity: Math.max(0, 1 - used) };
    return { opacity: reduced ? .85 : .7 + .3 * Math.sin((now - gate.start) * 5) };
  });
  const burst = useAnimatedStyle(() => {
    const t = gate.usedAt === null ? -1 : (motion.value.now - gate.usedAt) / GATE_FADE;
    if (t < 0 || t > 1) return { opacity: 0 };
    return { opacity: 1 - t, transform: [{ scale: reduced ? 1 : .3 + .75 * Math.sqrt(t) }] };
  });
  const flash = useAnimatedStyle(() => {
    const t = gate.usedAt === null ? -1 : (motion.value.now - gate.usedAt) / GATE_FADE;
    if (t < 0 || t > .7) return { opacity: 0 };
    // Blooms out fast, holds bright for a beat, then fades.
    return { opacity: t < .25 ? 1 : 1 - (t - .25) / .45, transform: [{ scale: reduced ? 1 : .45 + .75 * Math.min(1, t / .3) }] };
  });
  const sparks = useAnimatedStyle(() => {
    const t = gate.usedAt === null ? -1 : (motion.value.now - gate.usedAt) / GATE_FADE;
    if (reduced || t < 0 || t > 1) return { opacity: 0 };
    return { opacity: 1 - t * t, transform: [{ scale: .9 + .1 * t }, { rotate: `${t * 18}deg` }] };
  });
  const clink = useAnimatedStyle(() => {
    const t = clinkAt === null ? -1 : (motion.value.now - clinkAt) / .28;
    if (t < 0 || t > 1) return { opacity: 0 };
    return { opacity: 1 - t, transform: [{ scale: reduced ? 1 : .6 + .8 * t }] };
  });
  const value = useAnimatedStyle(() => {
    const t = gate.usedAt === null ? -1 : (motion.value.now - gate.usedAt) / .7;
    return { opacity: t < 0 || t > 1 ? 0 : 1 - t * t, transform: [{ translateY: reduced ? 0 : -t * height * .07 }, { scale: reduced ? 1 : 1 + .25 * Math.min(1, t * 4) }] };
  });
  const B = h * 2.6, F = h * 3;
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + .2, r0 = B * .37, r1 = B * (i % 2 ? .45 : .5);
    return `M${B / 2 + Math.cos(a) * r0} ${B / 2 + Math.sin(a) * r0} L${B / 2 + Math.cos(a) * r1} ${B / 2 + Math.sin(a) * r1}`;
  }).join(" ");
  // The field runs between the posts; each post is a solid block the gate's full height, with a short lip above and
  // below that reaches over the field's end and clamps it.
  const fy = h * .19, fh = h - fy * 2, fx = cap - 1, fw = whole - fx * 2, reach = cap * .32, lip = fy + h * .07, r = Math.min(8, cap * .3);
  const lips = `M${cap - 2} ${fy - 3} H${cap + reach} V${lip} H${cap - 2} Z M${cap - 2} ${h - lip} H${cap + reach} V${h - fy + 3} H${cap - 2} Z`;
  const up = !minus, ax = cap / 2, as = cap * .24;
  const arrow = up ? `M${ax} ${h / 2 - as} L${ax + as} ${h / 2 + as * .7} L${ax - as} ${h / 2 + as * .7} Z`
    : `M${ax} ${h / 2 + as} L${ax + as} ${h / 2 - as * .7} L${ax - as} ${h / 2 - as * .7} Z`;
  const posts = (side: -1 | 1) => <Svg width={cap + reach} height={h} style={{ position: "absolute", top: 0, [side < 0 ? "left" : "right"]: 0, transform: [{ scaleX: -side }] }}>
    <Defs>
      <LinearGradient id={`${id}-p${side}`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={GATE_POST.light} /><Stop offset=".45" stopColor={GATE_POST.mid} /><Stop offset="1" stopColor={GATE_POST.dark} />
      </LinearGradient>
    </Defs>
    <Rect x={1} y={1} width={cap - 2} height={h - 2} rx={r} fill={`url(#${id}-p${side})`} stroke={GATE_POST.line} strokeWidth={2.2} />
    <Path d={lips} fill={GATE_POST.mid} stroke={GATE_POST.line} strokeWidth={2} strokeLinejoin="round" />
    <Rect x={3.5} y={3.5} width={cap - 7} height={h * .16} rx={r * .6} fill="rgba(255,255,255,.14)" />
    <Path d={arrow} fill={look.arrow} stroke={GATE_POST.line} strokeWidth={.8} strokeLinejoin="round" />
  </Svg>;
  const fs = Math.round(h * .6);
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: height * GATE_Y - h / 2, width: whole, height: h }, ride]}>
    {/* The ring and sparks spread behind the gate. */}
    <Animated.View style={[{ position: "absolute", left: whole / 2 - B / 2, top: h / 2 - B / 2, width: B, height: B }, burst]}>
      <Svg width={B} height={B}>
        <Circle cx={B / 2} cy={B / 2} r={B * .42} fill="none" stroke={rim} strokeWidth={B * .055} />
        <Circle cx={B / 2} cy={B / 2} r={B * .42} fill="none" stroke={ring} strokeWidth={B * .028} />
      </Svg>
    </Animated.View>
    <Animated.View style={[{ position: "absolute", left: whole / 2 - B / 2, top: h / 2 - B / 2, width: B, height: B }, sparks]}>
      <Svg width={B} height={B}>
        <Path d={rays} stroke={rim} strokeWidth={5.5} strokeLinecap="round" />
        <Path d={rays} stroke={ring} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    </Animated.View>
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: whole, height: h }, body]}>
      {/* The field's glow spills past its edges. */}
      <Animated.View style={[{ position: "absolute", top: fy - 4, left: fx + 4, width: fw - 8, height: fh + 8, borderRadius: fh, backgroundColor: look.glow,
        shadowColor: look.glow, shadowOpacity: 1, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } }, glow]} />
      <Svg width={whole} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={look.deep} /><Stop offset=".14" stopColor={look.edge} /><Stop offset=".42" stopColor={look.core} />
            <Stop offset=".62" stopColor={look.core} /><Stop offset="1" stopColor={look.edge} />
          </LinearGradient>
          <RadialGradient id={`${id}-r`} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={.85} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={fx} y={fy} width={fw} height={fh} fill={`url(#${id}-f)`} />
        <Rect x={fx} y={fy} width={fw} height={fh} fill={`url(#${id}-r)`} />
        {minus && usedAt !== null && <Path d={`M${whole * .5} ${h * .5} L${whole * .34} ${fy + 2} M${whole * .5} ${h * .5} L${whole * .7} ${fy + fh * .2} M${whole * .5} ${h * .5} L${whole * .4} ${fy + fh - 2} M${whole * .5} ${h * .5} L${whole * .64} ${fy + fh - 3}`}
          stroke={look.deep} strokeWidth={1.8} strokeLinecap="round" />}
      </Svg>
      {posts(-1)}
      {posts(1)}
      <Svg width={whole} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
        <SvgText x={whole / 2} y={h / 2 + fs * .36} textAnchor="middle" fontSize={fs} fontWeight="900" fontFamily={sans}
          fill="#FFFFFF" stroke={GATE_POST.line} strokeWidth={fs * .26} strokeLinejoin="round">{GATE_LABEL[kind]}</SvgText>
        <SvgText x={whole / 2} y={h / 2 + fs * .36} textAnchor="middle" fontSize={fs} fontWeight="900" fontFamily={sans} fill="#FFFFFF">{GATE_LABEL[kind]}</SvgText>
      </Svg>
    </Animated.View>
    {/* The hit: a bright bloom from the middle of the field washes over the gate for a moment, like the arcade
     * reference. It covers the label while it lasts; the value floats up above it. */}
    <Animated.View style={[{ position: "absolute", left: whole / 2 - F / 2, top: h / 2 - F / 2, width: F, height: F }, flash]}>
      <Svg width={F} height={F}>
        <Defs>
          <RadialGradient id={`${id}-x`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} /><Stop offset=".32" stopColor="#FFFFFF" stopOpacity={.95} />
            <Stop offset=".6" stopColor={ring} stopOpacity={.6} /><Stop offset="1" stopColor={ring} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={F / 2} cy={F / 2} r={F / 2} fill={`url(#${id}-x)`} />
      </Svg>
    </Animated.View>
    {/* A ball on a post: a small spark off that post. */}
    <Animated.View style={[{ position: "absolute", top: h / 2 - h * .45, width: h * .9, height: h * .9, [clinkSide < 0 ? "left" : "right"]: cap / 2 - h * .45 }, clink]}>
      <Svg width={h * .9} height={h * .9} viewBox="0 0 24 24">
        <Path d="M12 1 L14 10 L23 12 L14 14 L12 23 L10 14 L1 12 L10 10 Z" fill="#FFF3C4" stroke="#8E6A2C" strokeWidth={1.2} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
    <Animated.Text allowFontScaling={false} style={[styles.gateValue, { top: -h * .85, left: 0, right: 0, color: look.rim }, value]}>
      {GATE_LABEL[kind]}</Animated.Text>
  </Animated.View>;
}

/** The Shield card: a bubble round the player while it still has hits to block, flashing when it blocks one. */
export function PlayerGuard({ width, height, motion, reduced, guard }: Scene & { guard: number }) {
  const size = width * .44;
  const style = useAnimatedStyle(() => {
    const { now, guardAt, x, jump } = motion.value;
    const t = now - guardAt;
    const flash = t >= 0 && t < .45 ? 1 - t / .45 : 0;
    return {
      opacity: guard > 0 ? .55 + .45 * flash : flash,
      transform: [
        { translateX: x * width - size / 2 },
        { translateY: height * (GROUND - jump * .17) - size * .92 },
        { scale: reduced ? 1 : 1 + .12 * flash },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: size, height: size }, style]}>
    <ShieldBubble id="player-guard" />
  </Animated.View>;
}

export function FightAttack(props: Scene & { attack: Attack; label: string; warn: string }) {
  const { label, warn, ...scene } = props;
  return <View pointerEvents="none" accessible accessibilityLiveRegion="assertive" accessibilityLabel={label} style={StyleSheet.absoluteFill}>
    {scene.attack.kind === "wave" ? <JumpBand {...scene} warn={warn} />
      // A triple can't be dodged, so it shows one "brace" pill in the middle instead of three "move" pills.
      : scene.attack.lanes.map((lane) => <AimedShot key={lane} {...scene} lane={lane}
        warn={scene.attack.kind !== "triple" || lane === 1 ? warn : null} />)}
  </View>;
}

/** 「被打中了」 rises from the player when an attack lands. */
export function HurtText({ width, height, motion, reduced, finishTime, text }: Scene & { finishTime: SharedValue<number>; text: string }) {
  const style = useAnimatedStyle(() => {
    const { now, hurtAt, x, jump } = motion.value;
    const progress = Math.min(1, (now + finishTime.value - hurtAt) / .9);
    return {
      opacity: progress < .06 ? progress / .06 : Math.max(0, (1 - progress) / .35),
      transform: [
        { translateX: x * width - width * .25 },
        { translateY: height * (GROUND - .3 - jump * .17) - (reduced ? 0 : progress * height * .05) },
      ],
    };
  });
  return <Animated.Text pointerEvents="none" allowFontScaling={false} style={[styles.hurt, { width: width * .5 }, style]}>{text}</Animated.Text>;
}

export function HitEdge({ motion, finishTime }: { motion: SharedValue<FightFrame>; finishTime: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - (motion.value.now + finishTime.value - motion.value.hurtAt) / .24) }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderWidth: 8, borderColor: "rgba(163,54,79,.75)" }, style]} />;
}

const styles = StyleSheet.create({
  warnRow: { position: "absolute", top: -24, left: -40, right: -40, alignItems: "center" },
  warning: { fontFamily: sans, fontSize: 12, fontWeight: "700", color: C.white, paddingHorizontal: 8, paddingVertical: 3, overflow: "hidden", borderRadius: 20 },
  bandText: { fontSize: 14, paddingHorizontal: 12, backgroundColor: C.ink },
  layer: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  damage: { position: "absolute", width: "100%", textAlign: "center", fontFamily: serif, fontSize: 18, fontWeight: "700", color: C.white,
    textShadowColor: C.plum, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
  praise: { position: "absolute", width: "100%", textAlign: "center", fontFamily: serif, fontSize: 28, fontWeight: "700",
    textShadowColor: "rgba(255,255,255,.95)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 },
  streak: { position: "absolute", borderRadius: 3, backgroundColor: "rgba(255,255,255,.85)" },
  gateValue: { position: "absolute", textAlign: "center", fontFamily: serif, fontSize: 30, fontWeight: "700",
    textShadowColor: "rgba(255,255,255,.95)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  hurt: { position: "absolute", left: 0, top: 0, textAlign: "center", fontFamily: serif, fontSize: 22, fontWeight: "700", color: C.wax,
    textShadowColor: "rgba(255,255,255,.95)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 },
});

import type { BallKind, Rarity } from "../../services/game";

export type FightMode = "corrupted" | "landmark" | "home";
export type DodgeInput = "left" | "jump" | "right";
export type FightEnd = "won" | "lost" | "timeout" | "expired" | "empty";
export type BallStock = Record<BallKind, number>;
export const LANES = [.2, .5, .8] as const;
export const GROUND = .865;
export const BOSS_Y = .31;
export const LIVES = 3;
/** A ball leaves every second, moving or not (DF3). The first one goes soon after the fight starts. */
export const FIRE = 1;
export const FIRST_THROW = .8;
export const MOVE = .13;
export const JUMP = .7;
export const FLIGHT = .62;
export const INVULNERABLE = 1;
export const LANDMARK_SECONDS = 150;

/** F1 troops and lanes (docs/design/fight-system.md): Journey troop fights get Wax Crabs, and a ball hits only the first
 * enemy in your lane. On in development; Codex turns it on for production. */
export const FIGHT_TROOPS = true;
/** Where enemies stand (fractions of the stage height): the near back row and the far back row. */
export const ROW_Y = { near: .48, far: BOSS_Y } as const;
/** Enemy widths as fractions of the stage width. A lone enemy or leader is bigger than formation troops. */
export const LONE_SIZE = .46;
export const ROW_SIZE = { near: .38, far: .34 } as const;
/** The size of the one capsule in fights without troops (Landmark, Today's Hunt), unchanged from DF3. */
export const BOSS_SIZE = .36;
/** A minion crab is quick to break: a ball only hits what is in front of you, so each extra enemy costs time to line up. */
export const CRAB_HP = 2;
export type Row = keyof typeof ROW_Y;
/** Elite skills (F2). Each shows in the fight itself, never as an icon. */
/** Heal was taken out: it made elites almost impossible to break (Roy, 2026-12-04). */
export type Skill = "poison" | "shield" | "summon" | "haste";
export const SKILLS: readonly Skill[] = ["poison", "shield", "summon", "haste"];
/** 0 is an ordinary enemy; 1 a blue elite (1 skill); 2 a yellow elite (2 skills). */
export type Tier = 0 | 1 | 2;
export const SHIELD_HP = 4;
export type Enemy = {
  /** The leader is a named vessel (the Corrupted Capsule, an elite); a crab is a generic troop. */
  kind: "leader" | "crab";
  /** A named vessel other than the fight's own capsule (dungeon elites). */
  vessel?: string;
  tier: Tier;
  skills: Skill[];
  /** What's left of the shield bubble. */
  shield: number;
  /** When the bubble last took a hit (fight seconds). */
  shieldHitAt: number;
  /** Uses the full attack table. Ordinary troops in a group fire single aimed shots instead. */
  full: boolean;
  lane: number;
  row: Row;
  size: number;
  hp: number;
  max: number;
  /** The one capsule of a fight without troops covers every lane, so every ball hits it as before. */
  wide: boolean;
  diedAt: number | null;
};
export const enemyX = (enemy: Enemy) => enemy.wide ? .5 : LANES[enemy.lane];
export const enemyY = (enemy: Enemy) => ROW_Y[enemy.row];

/** How many crabs come with a Corrupted Capsule, by rarity: common 60/40/0, uncommon 40/40/20, rare 30/30/40 (alone/1/2). */
export const CRAB_ODDS: Record<Rarity, readonly [number, number, number]> = {
  common: [.6, .4, 0], uncommon: [.4, .4, .2], rare: [.3, .3, .4],
};
export function crabCount(rarity: Rarity, roll: number) {
  const [alone, one] = CRAB_ODDS[rarity];
  return roll < alone ? 0 : roll < alone + one ? 1 : 2;
}

/** Who stands on the field. The fight's total health stays the same; each crab takes 3 of it and the capsule keeps the rest. */
const NO_SKILLS = { tier: 0 as Tier, skills: [] as Skill[], shield: 0, shieldHitAt: -10 };
export const crab = (lane: number, row: Row, hp: number): Enemy =>
  ({ kind: "crab", ...NO_SKILLS, skills: [], full: false, lane, row, size: ROW_SIZE[row], hp, max: hp, wide: false, diedAt: null });
export const elite = (vessel: string, tier: 1 | 2, skills: Skill[], hp: number): Enemy =>
  ({ kind: "leader", ...NO_SKILLS, vessel, tier, skills, shield: skills.includes("shield") ? SHIELD_HP : 0, full: true,
    lane: 1, row: "far", size: LONE_SIZE, hp, max: hp, wide: false, diedAt: null });

export function lineUp(total: number, troops: { rarity: Rarity; random: () => number } | null): Enemy[] {
  if (!troops) return [{ kind: "leader", ...NO_SKILLS, skills: [], full: true, lane: 1, row: "far", size: BOSS_SIZE, hp: total, max: total, wide: true, diedAt: null }];
  const crabs = Math.min(crabCount(troops.rarity, troops.random()), Math.floor((total - 1) / CRAB_HP));
  const lanes = crabs === 2 ? [0, 2] : crabs === 1 ? [troops.random() < .5 ? 0 : 2] : [];
  const leaderHp = total - crabs * CRAB_HP;
  return [
    { kind: "leader", ...NO_SKILLS, skills: [], full: true, lane: 1, row: "far", size: LONE_SIZE, hp: leaderHp, max: leaderHp, wide: false, diedAt: null },
    ...lanes.map((lane) => crab(lane, "near", CRAB_HP)),
  ];
}

/** A ball goes to the first living enemy in your lane, the near row first. With nobody there it misses. */
export function targetFor(enemies: readonly Enemy[], lane: number): number | null {
  let best: number | null = null;
  enemies.forEach((enemy, i) => {
    if (enemy.hp <= 0 || !(enemy.wide || enemy.lane === lane)) return;
    if (best === null || (enemy.row === "near" && enemies[best].row === "far")) best = i;
  });
  return best;
}

/** Elite health (F2 dungeon, and F5 elite Corrupted Capsules on Journey): blue 14, yellow 21, whatever the rarity. */
export const ELITE_HP: Record<1 | 2, number> = { 1: 14, 2: 21 };
export const fightHealth = (mode: FightMode, rarity: Rarity, tier: Tier = 0) =>
  mode === "landmark" ? 40 : mode === "home" ? 10 : tier ? ELITE_HP[tier] : { common: 10, uncommon: 12, rare: 14 }[rarity];

/** Different skills, picked at random: an elite has one per tier, a raid boss two (F4, F5). */
export function pickSkills(count: number, random: () => number): Skill[] {
  const pool = [...SKILLS];
  const out: Skill[] = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}

export type AttackKind = "shot" | "double" | "wave" | "triple";
type Weights = Record<AttackKind, number>;
/** How often each attack comes. Rare capsules use the late table from the start. */
export const ATTACK_WEIGHTS: Record<"early" | "late" | "landmark", Weights> = {
  early: { shot: 50, double: 20, wave: 25, triple: 5 },
  late: { shot: 35, double: 25, wave: 25, triple: 15 },
  landmark: { shot: 30, double: 25, wave: 30, triple: 15 },
};
/** A triple shot can't be dodged, so it is capped per fight and never takes the last life. */
export const TRIPLE_CAP: Record<FightMode, number> = { corrupted: 1, home: 1, landmark: 2 };
export const LATE_DAMAGE = .4;

export function attackTable(mode: FightMode, rarity: Rarity, tough: number) {
  return mode === "landmark" ? ATTACK_WEIGHTS.landmark : rarity === "rare" || tough >= LATE_DAMAGE ? ATTACK_WEIGHTS.late : ATTACK_WEIGHTS.early;
}

/** Weighted pick that never repeats the same attack three times running and skips a triple when it isn't allowed. */
export function pickAttack(table: Weights, recent: readonly AttackKind[], allowTriple: boolean, random: () => number): AttackKind {
  const [a, b] = recent.slice(-2);
  const options = (Object.keys(table) as AttackKind[])
    .filter((kind) => table[kind] > 0 && (kind !== "triple" || allowTriple) && !(a === kind && b === kind));
  const total = options.reduce((sum, kind) => sum + table[kind], 0);
  let roll = random() * total;
  for (const kind of options) {
    roll -= table[kind];
    if (roll < 0) return kind;
  }
  return options[options.length - 1];
}

/** Drag on the stage: the figure moves one lane for about every quarter of the stage width dragged. */
export const LANE_DRAG = .24;
export function dragLane(startLane: number, dx: number, width: number) {
  return Math.max(0, Math.min(2, startLane + Math.round(dx / (width * LANE_DRAG))));
}
/** A quick upward flick jumps: at least 30 px up within 160 ms, mostly vertical. */
export const FLICK_PX = 30;
export const FLICK_MS = 160;
export function isFlick(dx: number, dy: number, ms: number) {
  return ms <= FLICK_MS && -dy >= FLICK_PX && -dy > Math.abs(dx);
}

export const otherBall = (ball: BallKind): BallKind => ball === "wax" ? "gold" : "wax";
export function availableBall(ball: BallKind, stock: BallStock): BallKind | null {
  if (stock[ball] > 0) return ball;
  const other = otherBall(ball);
  return stock[other] > 0 ? other : null;
}

export type Attack = {
  at: number;
  /** A ball a −1 gate bounced back down: it lands where the gate was, and a jump also clears it. */
  bounce?: BallKind;
  warning: number;
  travel: number;
  kind: AttackKind;
  lanes: number[];
  /** Where the shot comes from (stage fractions); the capsule's spot when left out. */
  fromX?: number;
  fromY?: number;
  /** Which enemy fired it: an index into `enemies`. */
  from?: number;
};
/** A ball in the air. `target` is the enemy it will hit (null: a miss), and tx/ty where it lands. A homing ball (`homed`)
 * leaves straight and bends late. A ball a ×2 or ×3 gate made (`split`) flies on from the field, bowing out sideways. */
export type Flight = {
  id: number; at: number; x: number; lane: number; ball: BallKind; target: number | null; tx: number; ty: number;
  damage: number; homed: boolean; split?: { x: number; y: number; bow: number }; gated?: boolean;
};

/** F3 skill cards (docs/design/fight-system.md, "Skill cards"): picked between dungeon stages, kept for one run. */
export type CardId = "homing" | "frequent" | "hard" | "restore" | "shield";
export const CARDS: readonly CardId[] = ["homing", "frequent", "hard", "restore", "shield"];
export type Cards = Partial<Record<CardId, number>>;
export const CARD_MAX = 3;
/** Seconds between throws by Frequent Hit level. */
export const THROW_GAP = [FIRE, .76, .63, .52] as const;
export const cardLevel = (cards: Cards | undefined, id: CardId) => Math.min(CARD_MAX, cards?.[id] ?? 0);

/** Three different cards to choose from; a card at Lv3 has left the pool. */
export function dealCards(cards: Cards, random: () => number, count = 3): CardId[] {
  const pool = CARDS.filter((id) => cardLevel(cards, id) < CARD_MAX);
  const out: CardId[] = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}

/** F3 gates: a field of light between two posts, bouncing like Pong across the front row. Only the field counts:
 * ×2 and ×3 split the ball, −1 bounces it back down. A ball that hits a post clinks off it and flies on as it was. */
export type GateKind = "x3" | "x2" | "minus";
export const GATES: Record<GateKind, { odds: number; speed: number; split: number }> = {
  x3: { odds: .18, speed: .62, split: 3 }, x2: { odds: .48, speed: .5, split: 2 }, minus: { odds: .34, speed: .34, split: 0 },
};
/** Half the field's width, and how wide each post is beyond it. GATE_EDGE is half the whole gate. */
export const GATE_HALF = .11;
export const GATE_CAP = .05;
export const GATE_EDGE = GATE_HALF + GATE_CAP;
export const GATE_BOUNCES = 4;
/** The gate row's height on the stage, and how far into its flight a ball crosses it. */
export const GATE_Y = .625;
export const GATE_K = .1;
/** How long a used gate takes to go: its burst plays out in this time. */
export const GATE_FADE = .45;
/** A bounced-back ball takes this long to land, so there is time to step aside or jump. */
export const BOUNCE_TIME = .75;
/** clinkAt / clinkSide: when a ball last hit a cap, and which one (−1 left, 1 right), for the spark. */
export type Gate = { kind: GateKind; start: number; usedAt: number | null; clinkAt?: number | null; clinkSide?: -1 | 1 };
export function gateKind(roll: number): GateKind {
  return roll < GATES.x3.odds ? "x3" : roll < GATES.x3.odds + GATES.x2.odds ? "x2" : "minus";
}

/** The Pong path: in from off the left edge, a hard bounce off each side 4 times at a steady speed, then out on the right.
 * Returns where the gate's centre is and the seconds since the last bounce (for the squash). */
export function gatePath(gate: Gate, t: number) {
  "worklet";
  const speed = GATES[gate.kind].speed;
  const L = GATE_EDGE, R = 1 - GATE_EDGE, span = R - L, d = Math.max(0, t - gate.start) * speed, first = R + GATE_EDGE;
  if (d <= first) return { x: -GATE_EDGE + d, since: 9 };
  const e = d - first, n = Math.floor(e / span), since = (e - Math.min(n, GATE_BOUNCES - 1) * span) / speed;
  if (n >= GATE_BOUNCES - 1) {
    const f = e - (GATE_BOUNCES - 1) * span;
    return { x: (GATE_BOUNCES - 1) % 2 ? L + f : R - f, since };
  }
  return { x: n % 2 ? L + (e - n * span) : R - (e - n * span), since };
}
export const gateGone = (gate: Gate, t: number) => {
  if (gate.usedAt !== null) return t >= gate.usedAt + GATE_FADE;
  const { x } = gatePath(gate, t);
  return t > gate.start + 1 && (x > 1 + GATE_EDGE || x < -GATE_EDGE - .01);
};

/** Where a ball goes. Without Homing: the first enemy in your lane, or a miss. Homing only steers balls that would miss:
 * Lv1 reaches the next lane, Lv2 any lane (nearest lane, then the front row). Lv3 sends every ball to an elite while one is up. */
export function aimFor(enemies: readonly Enemy[], lane: number, homing: number): { target: number | null; homed: boolean } {
  const alive = enemies.map((enemy, i) => ({ enemy, i })).filter(({ enemy }) => enemy.hp > 0);
  const far = (e: Enemy) => e.wide ? 0 : Math.abs(e.lane - lane);
  if (homing >= 3) {
    const top = alive.filter(({ enemy }) => enemy.tier > 0)
      .sort((a, b) => b.enemy.tier - a.enemy.tier || far(a.enemy) - far(b.enemy))[0];
    if (top) return { target: top.i, homed: far(top.enemy) > 0 };
  }
  const own = targetFor(enemies, lane);
  if (own !== null || !homing) return { target: own, homed: false };
  const reach = homing >= 2 ? 2 : 1;
  const near = alive.filter(({ enemy }) => far(enemy) <= reach)
    .sort((a, b) => far(a.enemy) - far(b.enemy) || (a.enemy.row === "near" ? 0 : 1) - (b.enemy.row === "near" ? 0 : 1))[0];
  return near ? { target: near.i, homed: true } : { target: null, homed: false };
}
/** A poison pool on a lane: it warns from `warnAt`, then hurts from `at` until `end`. */
export type Pool = { lane: number; warnAt: number; at: number; end: number };
export const POISON = { first: 2.9, every: 5.6, warning: .83, lasts: 2.45, gap: .35 } as const;
export const HASTE = { speed: .72, gap: .65 } as const;
export const SUMMON_AT = 2.45;
/** A fight set up from outside: a dungeon stage's line-up, the lives carried into it, the run's cards and whether gates run. */
export type FightSetup = { enemies: Enemy[]; lives: number; maxLives: number; cards?: Cards; gates?: boolean };
/** A located fight made harder (F4 raid, F5 map elite). The leader takes the tier and skills; gates run if asked; and a
 * card pick comes up each time the leader's health first drops to one of `picks` (fractions of its health). */
export type Boost = { tier?: Tier; skills?: Skill[]; gates?: boolean; picks?: readonly number[] };
export type FightFrame = {
  now: number; x: number; jump: number; moving: number;
  hurtAt: number; throwAt: number; nextThrowAt: number; hitAt: number; spikeAt: number;
  /** When the Shield card last blocked a hit. */
  guardAt: number;
};
export const initialFrame: FightFrame = {
  now: 0, x: .5, jump: 0, moving: 0, hurtAt: -10, throwAt: -10, nextThrowAt: FIRST_THROW, hitAt: -10, spikeAt: -10, guardAt: -10,
};

/** The demo's active-play clock. All positions are fractions and all times are seconds. */
export class DodgeFight {
  /** Total health; it grows when an elite summons crabs. */
  maxHp: number;
  private timer: number;
  enemies: Enemy[];
  /** Crabs' single aimed shots, alongside the capsule's own attack. */
  shots: Attack[] = [];
  pools: Pool[] = [];
  lives = LIVES;
  readonly maxLives: number = LIVES;
  /** Bumps on any change the screen must draw that hp, lives and attacks don't show (shield, summon, pools). */
  version = 0;
  stock: BallStock;
  selected: BallKind = "wax";
  end: FightEnd | null = null;
  frame = { ...initialFrame };
  attack: Attack | null = null;
  /** Every ball in the air: thrown ones and the copies a gate made. */
  flights: Flight[] = [];
  gate: Gate | null = null;
  readonly cards: Cards;
  /** Hits the Shield card still blocks this fight. */
  guard = 0;
  private nextGateAt = Infinity;
  /** Raid card picks still to come (leader health fractions), and whether one is waiting for the player now. */
  private picks: number[] = [];
  pickDue = false;
  private nextFlightId = 1;
  readonly used: BallStock = { wax: 0, gold: 0 };
  damage = 0;
  /** Which praise word the last capsule hit shows (0–2). */
  hitWord = 0;
  /** The enemy the last ball hit. */
  struck = 0;
  private lane = 1;
  private moveAt = -10;
  private moveFrom = .5;
  private jumpAt = -10;
  private nextAttackAt = 1.8;
  private comboShot = false;
  private recent: AttackKind[] = [];
  /** Tests only: attacks to use next, in order, before the weighted pick. */
  forcedAttacks: AttackKind[] = [];
  private triples = 0;
  private turn: "full" | "wave" | "shot" | null = null;
  private crabTurn = 0;
  private nextPoison: number = POISON.first;
  private summoned = false;
  /** Dungeon stages (F2) use the group rules: a lone troop uses the full table, and crabs alone now and then fire a wave.
   * A Journey troop fight keeps F1's rule: crabs only ever fire single aimed shots, even after the capsule falls. */
  private readonly dungeon: boolean;

  constructor(readonly mode: FightMode, private readonly rarity: Rarity, stock: BallStock,
    private readonly random = Math.random, remote?: { health: number; maxHealth: number; seconds?: number }, troops = false, setup?: FightSetup,
    boost?: Boost) {
    // A hosted attempt brings its own length (admin sets 60–600 s per Landmark); 150 s is only the local default.
    this.timer = remote?.seconds ?? LANDMARK_SECONDS;
    this.dungeon = !!setup;
    if (setup) {
      this.enemies = setup.enemies;
      this.maxHp = setup.enemies.reduce((sum, enemy) => sum + enemy.max, 0);
      this.lives = setup.lives;
      this.maxLives = setup.maxLives;
      if (setup.gates) this.nextGateAt = 1.4 + random() * 1.9;
    } else {
      const tier = boost?.tier ?? 0;
      this.maxHp = remote?.maxHealth ?? fightHealth(mode, rarity, tier);
      // An elite on Journey comes alone (its Summon can still bring crabs), drawn at the lone-enemy size.
      this.enemies = lineUp(this.maxHp, troops && !tier ? { rarity, random } : null);
      const leader = this.enemies[0];
      if (tier) Object.assign(leader, { tier, wide: false, size: LONE_SIZE });
      if (boost?.skills?.length) Object.assign(leader, { skills: [...boost.skills], shield: boost.skills.includes("shield") ? SHIELD_HP : 0 });
      this.hp = remote?.health ?? this.maxHp;
      if (boost?.gates) this.nextGateAt = 1.4 + random() * 1.9;
      // A resumed attempt skips the picks it has already passed.
      this.picks = [...(boost?.picks ?? [])].sort((a, b) => b - a).filter((at) => leader.hp / leader.max > at);
    }
    this.cards = { ...setup?.cards };
    this.guard = cardLevel(this.cards, "shield");
    this.stock = { ...stock };
    this.selected = mode === "home" ? "wax" : availableBall("wax", stock) ?? "wax";
  }

  /** The newest ball that left the hand and is still in the air. */
  get flight(): Flight | null {
    for (let i = this.flights.length - 1; i >= 0; i--) if (!this.flights[i].split) return this.flights[i];
    return null;
  }

  /** Health left across every enemy. Setting it (a refused finish) puts the field back to that total, crabs first. */
  get hp() { return this.enemies.reduce((sum, enemy) => sum + enemy.hp, 0); }
  set hp(value: number) {
    let left = Math.max(0, Math.min(this.maxHp, value));
    for (const enemy of [...this.enemies].sort((a, b) => (a.kind === "crab" ? 0 : 1) - (b.kind === "crab" ? 0 : 1))) {
      enemy.hp = Math.min(enemy.max, left);
      left -= enemy.hp;
      enemy.diedAt = enemy.hp > 0 ? null : enemy.diedAt ?? this.frame.now;
    }
  }

  get secondsLeft() {
    return this.mode === "landmark" ? Math.max(0, Math.ceil(this.timer - this.frame.now)) : null;
  }

  /** A hosted attempt's expiry keeps running while local play is paused. */
  syncTimer(seconds: number) {
    if (this.mode === "landmark") this.timer = Math.min(this.timer, this.frame.now + Math.max(0, seconds));
  }

  get ball(): BallKind | null {
    return this.mode === "home" ? "wax" : availableBall(this.selected, this.stock);
  }

  chooseBall(ball: BallKind) {
    if (this.mode === "home" || this.end || this.stock[ball] <= 0 || ball === this.selected) return;
    this.selected = ball;
  }

  input(input: DodgeInput) {
    if (this.end || this.lives === 0) return;
    const { now } = this.frame;
    if (input === "jump") {
      if (now - this.jumpAt < JUMP) return;
      this.jumpAt = now;
      return;
    }
    this.moveTo(this.lane + (input === "left" ? -1 : 1));
  }

  get currentLane() { return this.lane; }

  /** Drag moves straight to a lane. Moving and jumping never stop the throwing. */
  moveTo(target: number) {
    if (this.end || this.lives === 0) return;
    const lane = Math.max(0, Math.min(2, target));
    if (lane === this.lane) return;
    this.lane = lane;
    this.moveFrom = this.frame.x;
    this.moveAt = this.frame.now;
  }

  private announceAttack(source = 0, only?: AttackKind) {
    const { now } = this.frame;
    const origin = this.enemies[source];
    const haste = origin.skills.includes("haste");
    const tough = 1 - this.hp / this.maxHp;
    const landmark = this.mode === "landmark";
    const [a, b] = this.recent.slice(-2);
    const combo = !this.comboShot && landmark && tough >= .5 && !(a === "wave" && b === "wave") && this.random() < .35;
    const allowTriple = this.lives >= 2 && this.triples < TRIPLE_CAP[this.mode];
    const forced = this.forcedAttacks.shift();
    const kind: AttackKind = only ?? forced ?? (this.comboShot ? "shot" : combo ? "wave" : null) ??
      pickAttack(attackTable(this.mode, this.rarity, tough), this.recent, allowTriple, this.random);
    if (kind === "triple") this.triples++;
    this.recent = [...this.recent.slice(-1), kind];
    // A triple glows longer so the player sees the unavoidable hit coming.
    // Haste: faster warnings and shots, and a shorter gap after the warning.
    const speed = haste ? HASTE.speed : 1;
    const warning = (.85 - .23 * tough - (landmark ? .12 : 0) + (kind === "triple" ? .3 : 0)) * speed;
    const travel = (kind === "wave" ? .62 : .7 - .15 * tough) * speed;
    // Double shots always threaten the player's lane and leave one of the other lanes safe.
    const otherLanes = [0, 1, 2].filter((lane) => lane !== this.lane);
    const lanes = kind === "wave" ? [] : kind === "triple" ? [0, 1, 2] : kind === "double"
      ? [this.lane, otherLanes[this.random() < .5 ? 0 : 1]].sort() : [this.lane];
    this.attack = { at: now, warning, travel, kind, lanes, fromX: enemyX(origin), fromY: enemyY(origin), from: source };
    this.nextAttackAt = now + warning + (combo ? travel + .12 : (1.25 + this.random() * .85 - tough * .5) * (haste ? HASTE.gap : 1));
    this.comboShot = combo;
  }

  /** A crab's single aimed shot at your lane, from where it stands. */
  private crabShot(index: number) {
    const crab = this.enemies[index];
    const { now } = this.frame;
    this.shots = [...this.shots, { at: now, warning: .85, travel: .7, kind: "shot", lanes: [this.lane], fromX: enemyX(crab), fromY: enemyY(crab), from: index }];
  }

  /** Who attacks next. A lone enemy, the Corrupted Capsule and elites use the full table. With ordinary troops beside them,
   * they take turns: the capsule about half the turns and an elite 65%, starting only when nothing else is in the air.
   * Troops fire single aimed shots and never put more than 2 lanes under fire. A group of troops alone now and then
   * fires a wave instead (22%, only when nothing else is in the air). */
  private takeTurn() {
    const { now } = this.frame;
    if (now < this.nextAttackAt) return;
    const alive = this.enemies.map((enemy, i) => enemy.hp > 0 ? i : -1).filter((i) => i >= 0);
    if (!alive.length) return;
    const busy = !!this.attack || this.shots.length > 0;
    const full = this.dungeon && alive.length === 1 ? alive : alive.filter((i) => this.enemies[i].full);
    const troops = alive.filter((i) => !full.includes(i));
    if (!troops.length) {
      if (!busy) this.announceAttack(full[0]);
      return;
    }
    // A turn queued for the capsule or an elite is dropped if it fell while waiting for the air to clear.
    if (this.turn === "full" && !full.length) this.turn = null;
    if (this.turn === null) {
      const share = full.length ? (this.enemies[full[0]].tier > 0 ? .65 : .5) : 0;
      this.turn = full.length && this.random() < share ? "full" : this.dungeon && !full.length && this.random() < .22 ? "wave" : "shot";
    }
    if (this.turn !== "shot") {
      if (busy) return;
      const wave = this.turn === "wave";
      this.turn = null;
      this.announceAttack(wave ? troops[this.crabTurn++ % troops.length] : full[0], wave ? "wave" : undefined);
      return;
    }
    if (this.attack && this.attack.kind !== "shot") return;
    const lanes = new Set([...(this.attack?.lanes ?? []), ...this.shots.flatMap((shot) => shot.lanes), this.lane]);
    if (lanes.size > 2) return;
    this.turn = null;
    this.crabShot(troops[this.crabTurn++ % troops.length]);
    this.nextAttackAt = now + .95 + this.random() * .5;
  }

  /** Elite skills that run on their own clocks: summon once, poison pools when the air is clear. */
  private useSkills() {
    const { now } = this.frame;
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      if (enemy.skills.includes("summon") && !this.summoned && now >= SUMMON_AT) {
        this.summoned = true;
        const cells: [Row, number][] = [["near", 0], ["near", 2], ["far", 0], ["far", 2], ["near", 1]];
        const free = cells.filter(([row, lane]) => !this.enemies.some((e) => e.hp > 0 && e.row === row && e.lane === lane));
        const room = Math.max(0, 3 - this.enemies.filter((e) => e.hp > 0).length);
        for (const [row, lane] of free.slice(0, Math.min(2, room))) {
          this.enemies = [...this.enemies, crab(lane, row, CRAB_HP)];
          this.maxHp += CRAB_HP;
        }
        this.version++;
      }
      if (enemy.skills.includes("poison") && now >= this.nextPoison && !this.attack && !this.shots.length) {
        this.nextPoison = now + POISON.every;
        const at = now + POISON.warning;
        this.pools = [...this.pools, { lane: this.lane, warnAt: now, at, end: at + POISON.lasts }];
        this.nextAttackAt = Math.max(this.nextAttackAt, at + POISON.gap);
        this.version++;
      }
    }
  }

  /** Did an attack that lands now catch the player? */
  private landed(attack: Attack, jumpTime: number) {
    if (attack.bounce && jumpTime < JUMP) return false;
    return attack.kind === "triple" ? true
      : attack.kind === "wave" ? jumpTime >= JUMP - .06
      : attack.lanes.some((lane) => Math.abs(this.frame.x - LANES[lane]) < .14);
  }

  /** A raid card was picked: it works from now on. Shield guards that many hits again and Restore gives lives back,
   * never above the fight's maximum; the other cards are read as they are used. */
  addCard(id: CardId) {
    if (!this.pickDue) return;
    this.pickDue = false;
    this.cards[id] = Math.min(CARD_MAX, cardLevel(this.cards, id) + 1);
    if (id === "shield") this.guard = cardLevel(this.cards, "shield");
    if (id === "restore") this.lives = Math.min(this.maxLives, this.lives + cardLevel(this.cards, "restore"));
    this.version++;
  }

  /** Lose a life unless still protected from the last hit. Returns true when the fight just ran out of lives. */
  private hurt() {
    const frame = this.frame;
    if (frame.now - Math.max(frame.hurtAt, frame.guardAt) < INVULNERABLE) return false;
    if (this.guard > 0) {
      this.guard--;
      frame.guardAt = frame.now;
      this.version++;
      return false;
    }
    frame.hurtAt = frame.now;
    this.lives--;
    return this.lives === 0;
  }

  finish(end: FightEnd) {
    this.end = end;
    this.attack = this.gate = null;
    this.flights = [];
    this.shots = [];
    this.pools = [];
  }

  /** Only advance while visible and playing. No timestamp from outside the fight enters these rules. */
  advance(delta: number) {
    // Play holds while a raid card pick is open.
    if (this.end || this.pickDue) return;
    const frame = this.frame;
    const now = frame.now += Math.min(delta, .05);
    const move = Math.min(1, (now - this.moveAt) / MOVE);
    const jumpTime = now - this.jumpAt;
    frame.moving = move < 1 ? Math.sin(move * Math.PI) : 0;
    frame.x = this.moveFrom + (LANES[this.lane] - this.moveFrom) * (1 - (1 - move) ** 3);
    frame.jump = jumpTime < JUMP ? Math.sin(Math.PI * jumpTime / JUMP) : 0;

    this.passGates();
    const arriving = this.flights.filter((flight) => now - flight.at >= FLIGHT);
    if (arriving.length) this.flights = this.flights.filter((flight) => !arriving.includes(flight));
    for (const { target, damage: hit } of arriving) {
      const enemy = target === null ? null : this.enemies[target];
      // A miss, or the enemy fell before the ball arrived: nothing happens.
      if (enemy && enemy.hp > 0) {
        if (enemy.shield > 0) {
          // The hit that breaks the bubble spends all its damage there.
          enemy.shield = Math.max(0, enemy.shield - hit);
          enemy.shieldHitAt = now;
          this.damage = 0;
          this.version++;
        } else {
          this.damage = Math.min(enemy.hp, hit);
          enemy.hp -= this.damage;
          if (enemy.hp === 0) enemy.diedAt = now;
        }
        this.struck = target!;
        this.hitWord = Math.floor(this.random() * 3);
        frame.hitAt = now;
      }
      if (this.hp === 0) { this.finish("won"); return; }
    }
    // A raid pauses for a card pick when the boss first drops to 2/3 and to 1/3 of its health.
    const boss = this.enemies[0];
    if (this.picks.length && boss.hp > 0 && boss.hp / boss.max <= this.picks[0]) {
      while (this.picks.length && boss.hp / boss.max <= this.picks[0]) this.picks.shift();
      this.pickDue = true;
      this.version++;
      return;
    }
    if (arriving.length && this.lives === 0 && !this.flights.length) { this.finish("lost"); return; }
    if (this.lives === 0) return;
    if (this.secondsLeft === 0) { this.finish("timeout"); return; }

    if (this.attack && now >= this.attack.at + this.attack.warning + this.attack.travel) {
      // The jump attack's spikes burst up at this moment; a player still in the air clears them.
      if (this.attack.kind === "wave") frame.spikeAt = now;
      const hit = this.landed(this.attack, jumpTime);
      this.attack = null;
      if (hit && this.hurt()) {
        this.shots = [];
        if (!this.flights.length) this.finish("lost");
        return;
      }
    }
    const landing = this.shots.filter((shot) => now >= shot.at + shot.warning + shot.travel);
    if (landing.length) {
      this.shots = this.shots.filter((shot) => !landing.includes(shot));
      if (landing.some((shot) => this.landed(shot, jumpTime)) && this.hurt()) {
        this.attack = null;
        this.shots = [];
        if (!this.flights.length) this.finish("lost");
        return;
      }
    }

    if (this.pools.length) {
      const ended = this.pools.filter((pool) => now >= pool.end);
      if (ended.length) { this.pools = this.pools.filter((pool) => now < pool.end); this.version++; }
      const airborne = jumpTime < JUMP;
      if (!airborne && this.pools.some((pool) => now >= pool.at && Math.abs(frame.x - LANES[pool.lane]) < .14) && this.hurt()) {
        this.attack = null;
        this.shots = [];
        if (!this.flights.length) this.finish("lost");
        return;
      }
    }

    const ball = this.ball;
    if (!ball && !this.flights.length) { this.finish("empty"); return; }
    this.useSkills();
    this.takeTurn();
    this.runGates();

    if (!ball || now < frame.nextThrowAt) return;
    // You always throw. The ball goes to the first enemy in your lane, or flies on and misses (Homing can steer it).
    const { target, homed } = aimFor(this.enemies, this.lane, cardLevel(this.cards, "homing"));
    const aim = target === null ? null : this.enemies[target];
    this.flights = [...this.flights, { id: this.nextFlightId++, at: now, x: frame.x, lane: this.lane, ball, target, homed,
      // Hard Hit adds its damage before any gate, so each copy a gate makes carries it.
      damage: (ball === "gold" ? 2 : 1) + cardLevel(this.cards, "hard"),
      tx: aim ? enemyX(aim) : LANES[this.lane], ty: aim ? enemyY(aim) : ROW_Y.far }];
    if (this.mode !== "home") {
      this.stock[ball]--;
      this.used[ball]++;
    }
    this.selected = this.ball ?? ball;
    frame.throwAt = now;
    frame.nextThrowAt = now + THROW_GAP[cardLevel(this.cards, "frequent")];
  }

  /** One gate on the field at a time: the next comes 1.2–2.6 s after one leaves. */
  private runGates() {
    const { now } = this.frame;
    if (this.gate && gateGone(this.gate, now)) {
      this.gate = null;
      this.nextGateAt = now + 1.2 + this.random() * 1.4;
      this.version++;
    }
    if (this.gate || now < this.nextGateAt) return;
    this.gate = { kind: gateKind(this.random()), start: now, usedAt: null };
    this.version++;
  }

  /** A thrown ball crosses the gate row early in its lob. Going through the field uses the gate up. */
  private passGates() {
    const gate = this.gate;
    const { now } = this.frame;
    for (const flight of this.flights) {
      if (flight.split || flight.gated || now - flight.at < GATE_K * FLIGHT) continue;
      flight.gated = true;
      if (!gate || gate.usedAt !== null) continue;
      const k = flight.homed ? GATE_K * GATE_K : GATE_K;
      const x = flight.x + (flight.tx - flight.x) * k;
      const crossed = flight.at + GATE_K * FLIGHT;
      if (crossed < gate.start) continue;
      const off = x - gatePath(gate, crossed).x;
      if (Math.abs(off) > GATE_EDGE) continue;
      if (Math.abs(off) > GATE_HALF) {
        // A cap: a clink and a spark, and the ball flies on untouched.
        gate.clinkAt = now;
        gate.clinkSide = off < 0 ? -1 : 1;
        this.version++;
        continue;
      }
      gate.usedAt = now;
      this.version++;
      const { split } = GATES[gate.kind];
      this.flights = this.flights.filter((f) => f !== flight);
      if (!split) {
        // −1: the field bounces the ball back down into the lane under the gate. Step aside or jump before it lands.
        const lane = [0, 1, 2].sort((a, b) => Math.abs(LANES[a] - x) - Math.abs(LANES[b] - x))[0];
        this.shots = [...this.shots, { at: now, warning: 0, travel: BOUNCE_TIME, kind: "shot", lanes: [lane], fromX: x, fromY: GATE_Y, bounce: flight.ball }];
        continue;
      }
      // ×2 / ×3: each copy goes to a different enemy if there is one, otherwise they meet on the same one from different sides.
      const foes = this.enemies.map((enemy, i) => ({ enemy, i })).filter(({ enemy }) => enemy.hp > 0)
        .sort((a, b) => Math.abs(a.enemy.lane - flight.lane) - Math.abs(b.enemy.lane - flight.lane)
          || (a.enemy.row === "near" ? 0 : 1) - (b.enemy.row === "near" ? 0 : 1)).map(({ i }) => i);
      const first = flight.target !== null && this.enemies[flight.target].hp > 0 ? flight.target : foes[0] ?? null;
      const order = first === null ? [] : [first, ...foes.filter((i) => i !== first)];
      const bows = split === 2 ? [-.07, .07] : [-.09, 0, .09];
      const laneOf = (t: number | null) => t === null ? flight.lane : this.enemies[t].wide ? 1 : this.enemies[t].lane;
      // Lay the copies out left to right, so the one going left bows left.
      const picks = bows.map((_, i) => order[i] ?? first).map((t, i) => ({ t, i })).sort((a, b) => laneOf(a.t) - laneOf(b.t) || a.i - b.i);
      this.flights = [...this.flights, ...picks.map(({ t }, j): Flight => {
        const aim = t === null ? null : this.enemies[t];
        return { ...flight, id: this.nextFlightId++, target: t, homed: false, gated: true, split: { x, y: GATE_Y, bow: bows[j] },
          tx: aim ? enemyX(aim) : LANES[flight.lane], ty: aim ? enemyY(aim) : ROW_Y.far };
      })];
    }
  }
}

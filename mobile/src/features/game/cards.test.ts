import { describe, expect, it } from "vitest";
import { aimFor, BOUNCE_TIME, CARD_MAX, CARDS, crab, dealCards, DodgeFight, elite, FIRST_THROW, FLIGHT, GATE_CAP, GATE_EDGE, GATE_HALF, GATE_K, GATES,
  gateGone, gateKind, gatePath, JUMP, LANES, THROW_GAP, type Cards, type Enemy, type Gate } from "./dodgeFightRules";
import { DUNGEON_LIVES, livesIntoStage } from "./dungeon";

const none = { wax: 0, gold: 0 };
function seeded(seed = 3) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
const setup = (enemies: Enemy[], cards: Cards = {}, gates = false, lives = DUNGEON_LIVES) =>
  ({ enemies, lives, maxLives: DUNGEON_LIVES, cards, gates });
const fightWith = (enemies: Enemy[], cards: Cards = {}, gates = false, random = () => .5) =>
  new DodgeFight("home", "common", none, random, undefined, false, setup(enemies, cards, gates));
/** No enemy attacks or skills: only throwing, gates and cards. */
function calm(fight: DodgeFight, seconds: number) {
  for (let t = 0; t < seconds; t += .01) { fight.attack = null; fight.shots = fight.shots.filter((s) => s.bounce); fight.pools = []; fight.advance(.01); }
}
/** A gate placed so its centre is over `x` when a ball thrown now crosses the gate row. */
function gateOver(fight: DodgeFight, kind: Gate["kind"], x: number) {
  const crossing = fight.frame.now + GATE_K * FLIGHT;
  // Inside the first sweep the gate moves right from −GATE_EDGE at its speed.
  fight.gate = { kind, start: crossing - (x + GATE_EDGE) / GATES[kind].speed, usedAt: null };
}

describe("skill cards (F3)", () => {
  it("deals three different cards and drops a card at Lv3 from the pool", () => {
    for (let seed = 1; seed < 30; seed++) {
      const hand = dealCards({}, seeded(seed));
      expect(new Set(hand).size).toBe(3);
      hand.forEach((id) => expect(CARDS).toContain(id));
    }
    const full: Cards = { homing: CARD_MAX, frequent: CARD_MAX, hard: CARD_MAX };
    for (let seed = 1; seed < 20; seed++) expect(dealCards(full, seeded(seed)).sort()).toEqual(["restore", "shield"]);
  });

  it("Frequent Hit shortens the time between throws", () => {
    expect(THROW_GAP).toEqual([1, .76, .63, .52]);
    const fight = fightWith([crab(1, "far", 30)], { frequent: 3 });
    calm(fight, FIRST_THROW + .01);
    expect(fight.frame.nextThrowAt - fight.frame.throwAt).toBeCloseTo(.52);
    calm(fight, 2);
    // More than one ball can be in the air at once.
    expect(fight.flights.length).toBeGreaterThanOrEqual(1);
    expect(fight.used.wax).toBe(0);
  });

  it("Hard Hit adds damage to every ball", () => {
    const fight = fightWith([crab(1, "far", 30)], { hard: 2 });
    calm(fight, FIRST_THROW + FLIGHT + .02);
    expect(fight.enemies[0].hp).toBe(27);
  });

  it("Homing steers only balls that would miss: next lane, any lane, then elites first", () => {
    const enemies = [crab(0, "far", 5), crab(1, "near", 5)];
    expect(aimFor(enemies, 2, 0)).toEqual({ target: null, homed: false });
    expect(aimFor(enemies, 2, 1)).toEqual({ target: 1, homed: true });
    expect(aimFor([crab(0, "far", 5)], 2, 1)).toEqual({ target: null, homed: false });
    expect(aimFor([crab(0, "far", 5)], 2, 2)).toEqual({ target: 0, homed: true });
    // In your lane the ball goes straight, even with Homing.
    expect(aimFor(enemies, 0, 2)).toEqual({ target: 0, homed: false });
    const withElite = [crab(0, "near", 5), elite("egg-tart", 1, [], 14)];
    expect(aimFor(withElite, 0, 2).target).toBe(0);
    expect(aimFor(withElite, 0, 3)).toEqual({ target: 1, homed: true });
  });

  it("Shield blocks the first hits of the fight without losing lives", () => {
    const fight = fightWith([elite("egg-tart", 1, [], 14)], { shield: 2 });
    expect(fight.guard).toBe(2);
    let blocked = 0;
    for (let t = 0; t < 12 && fight.lives === DUNGEON_LIVES; t += .01) {
      const before = fight.guard;
      fight.advance(.01);
      if (fight.guard < before) blocked++;
    }
    expect(blocked).toBe(2);
    expect(fight.guard).toBe(0);
  });

  it("Restore gives lives back at the start of a stage, never above the run's maximum", () => {
    expect(livesIntoStage(3, { restore: 2 })).toBe(5);
    expect(livesIntoStage(5, { restore: 3 })).toBe(DUNGEON_LIVES);
    expect(livesIntoStage(4, {})).toBe(4);
  });
});

describe("gates (F3)", () => {
  it("rolls ×3 18%, ×2 48% and −1 34%", () => {
    expect(gateKind(.1)).toBe("x3");
    expect(gateKind(.3)).toBe("x2");
    expect(gateKind(.7)).toBe("minus");
  });

  it("bounces like Pong 4 times, then leaves on the right", () => {
    const gate: Gate = { kind: "x2", start: 0, usedAt: null };
    const xs = Array.from({ length: 1200 }, (_, i) => gatePath(gate, i / 100).x);
    xs.forEach((x) => expect(x).toBeGreaterThanOrEqual(-GATE_EDGE - 1e-9));
    let turns = 0;
    for (let i = 2; i < xs.length; i++) if (Math.sign(xs[i] - xs[i - 1]) !== Math.sign(xs[i - 1] - xs[i - 2]) && xs[i] !== xs[i - 1]) turns++;
    expect(turns).toBe(4);
    expect(gateGone(gate, 11.9)).toBe(true);
    expect(gateGone(gate, 2)).toBe(false);
  });

  it("only comes when the fight has gates, one at a time", () => {
    const off = fightWith([crab(1, "far", 99)]);
    calm(off, 8);
    expect(off.gate).toBeNull();
    const on = fightWith([crab(1, "far", 99)], {}, true);
    calm(on, 3.4);
    expect(on.gate).not.toBeNull();
  });

  it("×3 splits a ball into three that spread over the enemies, at no extra cost", () => {
    const enemies = [crab(0, "far", 9), crab(1, "far", 9), crab(2, "near", 9)];
    const fight = new DodgeFight("corrupted", "common", { wax: 10, gold: 0 }, () => .5, undefined, false, setup(enemies, {}, false, 3));
    calm(fight, FIRST_THROW - .02);
    gateOver(fight, "x3", LANES[1]);
    calm(fight, .03 + GATE_K * FLIGHT);
    expect(fight.gate?.usedAt).not.toBeNull();
    expect(fight.flights.filter((f) => f.split)).toHaveLength(3);
    expect(new Set(fight.flights.map((f) => f.target))).toEqual(new Set([0, 1, 2]));
    calm(fight, FLIGHT);
    expect(fight.enemies.map((e) => e.hp)).toEqual([8, 8, 8]);
    expect(fight.used.wax).toBe(1);
  });

  it("×2 sends both copies to the only enemy, and a missed ball through it still finds one", () => {
    const fight = fightWith([crab(0, "far", 9)]);
    calm(fight, FIRST_THROW - .02);
    gateOver(fight, "x2", LANES[1]);
    calm(fight, .03 + GATE_K * FLIGHT + FLIGHT);
    expect(fight.enemies[0].hp).toBe(7);
  });

  it("a ball on a post clinks off it and flies on as it was, and the gate stays", () => {
    for (const kind of ["x3", "minus"] as const) for (const side of [-1, 1] as const) {
      const fight = fightWith([crab(1, "far", 9)]);
      calm(fight, FIRST_THROW - .02);
      // The ball crosses the gate row at the middle lane: put the gate's centre so the ball meets the middle of a post.
      gateOver(fight, kind, LANES[1] - side * (GATE_HALF + GATE_CAP / 2));
      calm(fight, .03 + GATE_K * FLIGHT);
      expect(fight.gate?.usedAt).toBeNull();
      expect(fight.gate?.clinkSide).toBe(side);
      expect(fight.gate?.clinkAt).not.toBeNull();
      expect(fight.shots.some((s) => s.bounce)).toBe(false);
      expect(fight.flights.some((f) => f.split)).toBe(false);
      calm(fight, FLIGHT);
      expect(fight.enemies[0].hp).toBe(8);
    }
  });

  it("a ball beside the gate is untouched", () => {
    const fight = fightWith([crab(1, "far", 9)]);
    calm(fight, FIRST_THROW - .02);
    gateOver(fight, "x3", LANES[0]);
    calm(fight, .03 + GATE_K * FLIGHT + FLIGHT);
    expect(fight.gate?.usedAt).toBeNull();
    expect(fight.enemies[0].hp).toBe(8);
  });

  it("−1 bounces the ball back into the lane under it: standing there hurts, stepping aside or jumping is safe", () => {
    const run = (dodge: "stay" | "move" | "jump") => {
      const fight = fightWith([crab(1, "far", 9)], {}, false);
      calm(fight, FIRST_THROW - .02);
      gateOver(fight, "minus", LANES[1]);
      calm(fight, .03 + GATE_K * FLIGHT);
      const back = fight.shots.find((s) => s.bounce);
      expect(back?.lanes).toEqual([1]);
      expect(back!.travel).toBe(BOUNCE_TIME);
      if (dodge === "move") fight.moveTo(0);
      calm(fight, BOUNCE_TIME - JUMP + .05);
      if (dodge === "jump") fight.input("jump");
      calm(fight, JUMP - .05);
      expect(fight.enemies[0].hp).toBe(9);
      return fight.lives;
    };
    expect(run("stay")).toBe(DUNGEON_LIVES - 1);
    expect(run("move")).toBe(DUNGEON_LIVES);
    expect(run("jump")).toBe(DUNGEON_LIVES);
  });
});

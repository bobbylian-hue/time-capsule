import { describe, expect, it } from "vitest";
import { CRAB_HP, DodgeFight, HEAL, POISON, SHIELD_HP, SUMMON_AT, elite, crab, FIRST_THROW, FLIGHT, FIRE } from "./dodgeFightRules";
import { BLUE_HP, DUNGEON_LIVES, dungeonStage, PAIR_HP, YELLOW_HP } from "./dungeon";

const stock = { wax: 0, gold: 0 };
const vessels = ["egg-tart", "rooster", "pedicab"];
function seeded(seed = 7) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
const fightWith = (enemies: ReturnType<typeof dungeonStage>, lives = DUNGEON_LIVES, random = () => .5) =>
  new DodgeFight("home", "common", stock, random, undefined, false, { enemies, lives, maxLives: DUNGEON_LIVES });
/** Advance with every attack cancelled, to test one thing at a time. */
function calm(fight: DodgeFight, seconds: number) {
  for (let t = 0; t < seconds; t += .01) { fight.attack = null; fight.shots = []; fight.advance(.01); }
}

describe("dungeon stages (F2)", () => {
  it("builds a crab pair, then a blue elite or a formation, then a yellow elite", () => {
    for (let seed = 1; seed < 40; seed++) {
      const random = seeded(seed);
      const pair = dungeonStage(0, vessels, random);
      expect(pair.map((e) => [e.kind, e.hp])).toEqual([["crab", PAIR_HP], ["crab", PAIR_HP]]);
      expect(pair[0].lane).not.toBe(pair[1].lane);
      expect(pair[0].row).not.toBe(pair[1].row);
      const middle = dungeonStage(1, vessels, random);
      if (middle.length === 1) expect(middle[0]).toMatchObject({ tier: 1, hp: BLUE_HP, vessel: "rooster", full: true });
      else {
        expect(middle.map((e) => e.lane)).toEqual([0, 1, 2]);
        expect(new Set(middle.map((e) => e.row)).size).toBe(2);
      }
      const last = dungeonStage(2, vessels, random);
      expect(last[0]).toMatchObject({ tier: 2, hp: YELLOW_HP, vessel: "pedicab" });
      expect(new Set(last[0].skills).size).toBe(2);
    }
  });

  it("carries lives in and uses the run's maximum", () => {
    const fight = fightWith(dungeonStage(0, vessels, seeded()), 4);
    expect(fight.lives).toBe(4);
    expect(fight.maxLives).toBe(DUNGEON_LIVES);
    expect(fight.maxHp).toBe(PAIR_HP * 2);
  });

  it("shield soaks 4 damage before health, and the breaking hit spends everything there", () => {
    const fight = fightWith([elite("rooster", 1, ["shield"], BLUE_HP)]);
    calm(fight, FIRST_THROW + FLIGHT + .02);
    expect(fight.enemies[0].shield).toBe(SHIELD_HP - 1);
    expect(fight.hp).toBe(BLUE_HP);
    calm(fight, FIRE * 3);
    expect(fight.enemies[0].shield).toBe(0);
    expect(fight.hp).toBe(BLUE_HP);
    calm(fight, FIRE + .1);
    expect(fight.hp).toBe(BLUE_HP - 1);
  });

  it("summon adds up to 2 crabs once, never above 3 on the field", () => {
    const fight = fightWith([elite("rooster", 1, ["summon"], BLUE_HP)]);
    calm(fight, SUMMON_AT + .05);
    expect(fight.enemies.filter((e) => e.kind === "crab")).toHaveLength(2);
    expect(fight.maxHp).toBe(BLUE_HP + 2 * CRAB_HP);
    calm(fight, 5);
    expect(fight.enemies).toHaveLength(3);
    const crowded = fightWith([elite("rooster", 2, ["summon", "heal"], YELLOW_HP), crab(0, "near", 3)]);
    calm(crowded, SUMMON_AT + .05);
    expect(crowded.enemies).toHaveLength(3);
  });

  it("heal restores up to 2 every 3.8 s, never above max", () => {
    const fight = fightWith([elite("rooster", 1, ["heal"], BLUE_HP)]);
    fight.moveTo(0);
    fight.enemies[0].hp = 11;
    calm(fight, HEAL.every + .02);
    expect(fight.enemies[0].hp).toBe(13);
    calm(fight, HEAL.every);
    expect(fight.enemies[0].hp).toBe(BLUE_HP);
  });

  it("poison leaves a pool that hurts while you stand in it", () => {
    const fight = fightWith([elite("rooster", 1, ["poison"], BLUE_HP)]);
    calm(fight, POISON.first + .02);
    expect(fight.pools).toHaveLength(1);
    expect(fight.pools[0].lane).toBe(1);
    expect(fight.lives).toBe(DUNGEON_LIVES);
    calm(fight, POISON.warning + .05);
    expect(fight.lives).toBe(DUNGEON_LIVES - 1);
    fight.moveTo(2);
    calm(fight, 1.5);
    expect(fight.lives).toBe(DUNGEON_LIVES - 1);
    calm(fight, POISON.lasts);
    expect(fight.pools).toHaveLength(0);
  });

  it("haste shortens warnings and shots", () => {
    const plain = fightWith([elite("rooster", 1, ["heal"], BLUE_HP)]);
    const fast = fightWith([elite("rooster", 1, ["haste"], BLUE_HP)]);
    for (const f of [plain, fast]) { f.forcedAttacks = ["shot"]; for (let t = 0; t < 1.9 && !f.attack; t += .01) f.advance(.01); }
    expect(fast.attack!.warning).toBeCloseTo(plain.attack!.warning * .72);
    expect(fast.attack!.travel).toBeCloseTo(plain.attack!.travel * .72);
  });

  it("a crab group takes turns, sometimes with a wave, and never marks more than 2 lanes", () => {
    const fight = fightWith(dungeonStage(1, ["a"], () => .9), 99, seeded(3));
    expect(fight.enemies).toHaveLength(3);
    let waves = 0, shots = 0;
    for (let t = 0; t < 40; t += .01) {
      fight.lives = 99;
      fight.advance(.01);
      if (fight.attack?.kind === "wave") waves++;
      shots = Math.max(shots, fight.shots.length);
      const lanes = new Set([...(fight.attack?.kind === "wave" ? [] : fight.attack?.lanes ?? []), ...fight.shots.flatMap((s) => s.lanes)]);
      expect(lanes.size).toBeLessThanOrEqual(2);
      expect(fight.attack?.kind === "triple" || fight.attack?.kind === "double").toBe(false);
    }
    expect(shots).toBeGreaterThan(0);
    expect(waves).toBeGreaterThan(0);
  });
});

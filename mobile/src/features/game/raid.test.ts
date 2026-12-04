import { describe, expect, it } from "vitest";
import { DodgeFight, ELITE_HP, fightHealth, FIRST_THROW, FLIGHT, LIVES, LONE_SIZE, SHIELD_HP, SKILLS, type Boost } from "./dodgeFightRules";
import { eliteBoost, RAID_PICKS, raidBoost } from "./raid";

const stock = { wax: 200, gold: 0 };
function seeded(seed = 7) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
/** No enemy attacks or skills: only throwing and the boss's health. */
function calm(fight: DodgeFight, seconds: number) {
  for (let t = 0; t < seconds && !fight.end && !fight.pickDue; t += .01) {
    fight.attack = null; fight.shots = []; fight.pools = []; fight.gate = null; fight.advance(.01);
  }
}
const raid = (boost: Boost, remote?: { health: number; maxHealth: number }) =>
  new DodgeFight("landmark", "uncommon", stock, () => .5, remote, false, undefined, boost);

describe("raid (F4)", () => {
  it("gives the Landmark boss two different skills, gates and two picks", () => {
    for (let seed = 1; seed < 40; seed++) {
      const boost = raidBoost(seeded(seed));
      expect(new Set(boost.skills).size).toBe(2);
      boost.skills!.forEach((skill) => expect(SKILLS).toContain(skill));
      expect(boost.gates).toBe(true);
      expect(boost.picks).toEqual(RAID_PICKS);
    }
    const fight = raid({ skills: ["shield", "haste"], gates: true, picks: RAID_PICKS });
    const boss = fight.enemies[0];
    expect(boss.skills).toEqual(["shield", "haste"]);
    expect(boss.shield).toBe(SHIELD_HP);
    // The boss keeps the Landmark's look and health: one big capsule covering every lane.
    expect(boss.wide).toBe(true);
    expect(boss.tier).toBe(0);
    expect(fight.maxHp).toBe(40);
  });

  it("pauses for a card at 2/3 and at 1/3 of the boss's health, and the card works at once", () => {
    const gated = raid({ skills: [], gates: true });
    let seen = false;
    for (let t = 0; t < 5; t += .01) { gated.attack = null; gated.shots = []; gated.advance(.01); seen ||= !!gated.gate; }
    expect(seen).toBe(true);
    const fight = raid({ skills: [], picks: RAID_PICKS });
    calm(fight, 60);
    expect(fight.pickDue).toBe(true);
    expect(fight.enemies[0].hp).toBe(26);
    // Play holds while the pick is open.
    const now = fight.frame.now;
    fight.advance(.05);
    expect(fight.frame.now).toBe(now);
    fight.addCard("hard");
    expect(fight.pickDue).toBe(false);
    expect(fight.cards.hard).toBe(1);
    calm(fight, 60);
    expect(fight.pickDue).toBe(true);
    expect(fight.enemies[0].hp).toBeLessThanOrEqual(40 / 3);
    fight.addCard("hard");
    expect(fight.cards.hard).toBe(2);
    // No third pick: the fight runs to the end.
    calm(fight, 60);
    expect(fight.pickDue).toBe(false);
    expect(fight.end).toBe("won");
  });

  it("Shield and Restore picked mid-raid guard hits and give lives back, never above the maximum", () => {
    const fight = raid({ skills: [], picks: [.99] });
    calm(fight, FIRST_THROW + FLIGHT + .05);
    expect(fight.pickDue).toBe(true);
    fight.lives = 1;
    fight.addCard("restore");
    expect(fight.lives).toBe(2);
    fight.pickDue = true;
    fight.addCard("restore");
    expect(fight.lives).toBe(LIVES);
    fight.pickDue = true;
    fight.addCard("shield");
    expect(fight.guard).toBe(1);
  });

  it("a resumed attempt skips the picks it has already passed", () => {
    const fight = raid({ skills: [], picks: RAID_PICKS }, { health: 20, maxHealth: 40 });
    calm(fight, 60);
    expect(fight.enemies[0].hp).toBeLessThanOrEqual(40 / 3);
    fight.addCard("frequent");
    calm(fight, 60);
    expect(fight.end).toBe("won");
  });

  it("a card is ignored when no pick is open", () => {
    const fight = raid({ skills: [], picks: RAID_PICKS });
    fight.addCard("hard");
    expect(fight.cards.hard).toBeUndefined();
  });
});

describe("map elites (F5)", () => {
  it("blue and yellow elites use the dungeon's health, whatever the rarity", () => {
    expect(fightHealth("corrupted", "common", 1)).toBe(ELITE_HP[1]);
    expect(fightHealth("corrupted", "rare", 2)).toBe(ELITE_HP[2]);
    expect(ELITE_HP).toEqual({ 1: 14, 2: 21 });
    expect(fightHealth("corrupted", "rare")).toBe(14);
  });

  it("an elite comes alone with one skill per tier, at the lone-enemy size", () => {
    expect(eliteBoost(0, Math.random)).toBeUndefined();
    for (let seed = 1; seed < 30; seed++) {
      const blue = new DodgeFight("corrupted", "rare", stock, seeded(seed), undefined, true, undefined, eliteBoost(1, seeded(seed)));
      expect(blue.enemies).toHaveLength(1);
      expect(blue.enemies[0]).toMatchObject({ tier: 1, wide: false, size: LONE_SIZE, lane: 1, hp: 14 });
      expect(blue.enemies[0].skills).toHaveLength(1);
      const yellow = new DodgeFight("corrupted", "common", stock, seeded(seed), undefined, true, undefined, eliteBoost(2, seeded(seed)));
      expect(yellow.enemies[0]).toMatchObject({ tier: 2, hp: 21 });
      expect(new Set(yellow.enemies[0].skills).size).toBe(2);
    }
  });

  it("the server's health wins over the app's, and a Journey elite gets no gates or cards", () => {
    const fight = new DodgeFight("corrupted", "common", stock, () => .5, { health: 9, maxHealth: 21 }, true, undefined, eliteBoost(2, () => .1));
    expect(fight.maxHp).toBe(21);
    expect(fight.hp).toBe(9);
    let gates = 0;
    for (let t = 0; t < 30 && !fight.end; t += .01) {
      fight.attack = null; fight.shots = []; fight.pools = []; fight.advance(.01);
      if (fight.gate) gates++;
    }
    expect(fight.pickDue).toBe(false);
    expect(gates).toBe(0);
  });
});

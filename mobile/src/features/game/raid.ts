// F4 raid and F5 map elites (docs/design/fight-system.md, "Raid" and "Troop fight (Journey)").
import type { CorruptedCapsule } from "../../services/game";
import { pickSkills, type Boost, type Tier } from "./dodgeFightRules";

/** F4: Landmark fights become raids. On in development; Codex turns it on for production after its migration. */
export const FIGHT_RAID = typeof __DEV__ !== "undefined" && __DEV__;
/** F5: elite Corrupted Capsules on Journey. On in development; Codex turns it on once the waves spawn them. */
export const FIGHT_MAP_ELITES = typeof __DEV__ !== "undefined" && __DEV__;
/** A raid deals cards when the boss first drops to 2/3 and to 1/3 of its health. */
export const RAID_PICKS = [2 / 3, 1 / 3] as const;
export const RAID_SKILLS = 2;

/** A Landmark raid: two random elite skills for this attempt, gates the whole fight and two card picks. */
export function raidBoost(random: () => number): Boost {
  return { skills: pickSkills(RAID_SKILLS, random), gates: true, picks: RAID_PICKS };
}

/** The capsule's elite tier, or 0 while the switch is off. */
export const eliteTier = (capsule: Pick<CorruptedCapsule, "tier">): Tier => FIGHT_MAP_ELITES ? capsule.tier ?? 0 : 0;

/** A map elite: a blue elite has 1 random skill and a yellow one 2. No gates or cards: a Journey fight stays short. */
export function eliteBoost(tier: Tier, random: () => number): Boost | undefined {
  return tier ? { tier, skills: pickSkills(tier, random) } : undefined;
}

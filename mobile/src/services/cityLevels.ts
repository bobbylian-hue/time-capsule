// Your city: hunts bring copies of its six capsules. When a capsule has enough copies, gold coins level it
// up, from level 1 to 6, and the city around it grows with it. Levels, costs and the rule live on the server (Release 4); development plays a sample.
import { supabase } from "./supabase";
import { CITY_LEVELS, CITY_LEVELS_BACKEND, CITY_LEVELS_SAMPLE } from "./cityLevelsFlag";
export { CITY_LEVELS, CITY_LEVELS_BACKEND, CITY_LEVELS_SAMPLE };

/** The city a friend's visit shows. */
export const LEVELS_CITY = "taipei";
export const TOP_LEVEL = 6;
/** Every capsule and city starts here. */
export const FIRST_LEVEL = 1;
export type CityCapsule = { vessel_id: string; level: number; /** Copies you have towards the next level; missing for a friend's city. */ copies?: number };
/** `coins` is missing for a friend's city. `costs[0]` is what the step from level 1 to 2 takes, and so on. */
export type CityState = { city_id: string; capsules: CityCapsule[]; costs: number[]; /** The copies the same steps take. */ copy_costs: number[]; coins?: number };
export type CityErrorCode = "insufficient_copies" | "insufficient_coins" | "top_level" | "city_level" | "not_friends" | "unknown";
const CODES: CityErrorCode[] = ["insufficient_copies", "insufficient_coins", "top_level", "city_level", "not_friends"];
export class CityError extends Error { constructor(public code: CityErrorCode) { super(code); } }

/** The city is only as far along as its lowest capsule. */
export const cityLevel = (c: CityState) => c.capsules.length ? Math.min(...c.capsules.map((x) => x.level)) : FIRST_LEVEL;
export const cityPeople = (c: CityState) => 20 * c.capsules.reduce((n, x) => n + x.level - FIRST_LEVEL, 0);
export const stepCost = (c: CityState, x: CityCapsule): number | null => x.level >= TOP_LEVEL ? null : c.costs[x.level - FIRST_LEVEL] ?? null;
/** The copies the next level takes, or null at the top. */
export const stepCopies = (c: CityState, x: CityCapsule): number | null => x.level >= TOP_LEVEL ? null : c.copy_costs[x.level - FIRST_LEVEL] ?? null;
export const hasCopies = (c: CityState, x: CityCapsule) => { const need = stepCopies(c, x); return need !== null && (x.copies ?? 0) >= need; };
/** A finished hunt brings copies of the two capsules furthest behind that still need some, the fullest bar first. */
export const HUNT_COPIES = 2;
export const huntCopies = (c: CityState): string[] => c.capsules.filter((x) => x.level < TOP_LEVEL && !hasCopies(c, x))
  .sort((a, b) => a.level - b.level || (b.copies ?? 0) - (a.copies ?? 0)).slice(0, 2).map((x) => x.vessel_id);
/** A capsule waits for the others once it is ahead of the city. */
export const waitsForOthers = (c: CityState, x: CityCapsule) => x.level < TOP_LEVEL && x.level > cityLevel(c);
export const canRaise = (c: CityState, x: CityCapsule) => {
  const cost = stepCost(c, x);
  return cost !== null && hasCopies(c, x) && !waitsForOthers(c, x) && (c.coins ?? 0) >= cost;
};
const call = async (fn: string, args: Record<string, unknown>): Promise<CityState> => {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw new CityError(CODES.find((c) => error.message.includes(c)) ?? "unknown");
  return data as unknown as CityState;
};
/** Development only: a finished hunt's coins and copies. The live server credits them itself. */
export const earnSample = (coins: number, city: string | null) => {
  if (!CITY_LEVELS_SAMPLE) return;
  if (city && CAPSULES[city]) for (const v of huntCopies(sample.mine(city))) kept.copies[city]![CAPSULES[city]!.indexOf(v)]! += HUNT_COPIES;
  kept.coins += coins;
};
const uuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); });

export const cityLevels = {
  mine: (city: string): Promise<CityState> => CITY_LEVELS_BACKEND ? call("my_city", { p_city: city }) : Promise.resolve(sample.mine(city)),
  friend: (city: string, user: string): Promise<CityState> => CITY_LEVELS_BACKEND ? call("friend_city", { p_city: city, p_user: user }) : Promise.resolve(sample.friend(city)),
  /** One id per tap. Sending the same one again after a lost answer never charges twice. */
  newRequest: uuid,
  raise: async (city: string, vessel: string, request: string): Promise<CityState> =>
    CITY_LEVELS_BACKEND ? call("upgrade_city_capsule", { p_city: city, p_vessel: vessel, p_request_id: request }) : sample.raise(city, vessel, request),
};

// ---- development sample ----
/** Six capsules for every city with a Today's Hunt. */
const CAPSULES: Record<string, string[]> = {
  taipei: ["bubble-tea", "pineapple-cake", "teapot", "sky-lantern", "bamboo-tower", "north-gate"],
  hongkong: ["bolo-bun", "dim-sum-steamer", "tram", "rwb-bag", "clock-tower", "red-bird"],
  macau: ["egg-tart", "rooster", "pedicab", "candy-box", "lighthouse", "senado-fountain"],
  singapore: ["tiffin", "kamcheng", "orchid", "lucky-stars", "durian", "lionfish-fountain"],
};
export const LEVEL_CITIES = Object.keys(CAPSULES);
/** Every level costs twice the one before, while a hunt always pays the same 40 coins: the first hunt raises two
 *  capsules, and from hunts alone the city's five level-ups take about 3, 6, 12, 24 and 48 days. */
export const COSTS = [20, 40, 80, 160, 320];
/** Copies double in the same way, and a hunt's four keep step with its coins. */
export const COPY_COSTS = [2, 4, 8, 16, 32];
/** New cities in development: enough coins for all five level-ups of nearly two (3,720 each), and bars at every stage. */
const COINS_AT_START = 7000, NEW = [1, 1, 1, 1, 1, 1], STARTED = [2, 1, 6, 0, 1, 2];
const fresh = (coins: number, taipei: number[], copies: number[]) => ({ coins, copies: Object.fromEntries(LEVEL_CITIES.map((c) => [c, [...copies]])) as Record<string, number[]>, levels: Object.fromEntries(LEVEL_CITIES.map((c) => [c, c === "taipei" ? [...taipei] : [...NEW]])) as Record<string, number[]> });
let kept = fresh(COINS_AT_START, NEW, STARTED);
// Further along in development, to see every kind of bar: Hong Kong is half way and Singapore is finished.
kept.levels.hongkong = [4, 3, 3, 4, 3, 3]; kept.copies.hongkong = [16, 8, 5, 4, 8, 3];
kept.levels.singapore = [6, 6, 6, 6, 6, 6]; kept.copies.singapore = [0, 0, 0, 0, 0, 0];
const asked = new Set<string>();
export const resetCitySample = (coins = COINS_AT_START, taipei = NEW, copies = STARTED) => { kept = fresh(coins, taipei, copies); asked.clear(); };
const stateOf = (city: string, levels: number[], copies?: number[]): CityState => {
  const ids = CAPSULES[city];
  if (!ids) throw new CityError("unknown");
  return { city_id: city, costs: COSTS, copy_costs: COPY_COSTS, capsules: ids.map((vessel_id, i) => ({ vessel_id, level: levels[i]!, ...(copies && { copies: copies[i]! }) })) };
};
const sample = {
  mine: (city: string): CityState => ({ ...stateOf(city, kept.levels[city]!, kept.copies[city]), coins: kept.coins }),
  friend: (city: string): CityState => stateOf(city, [6, 5, 5, 6, 5, 5]),
  raise(city: string, vessel: string, request: string): CityState {
    const now = sample.mine(city), x = now.capsules.find((k) => k.vessel_id === vessel);
    if (asked.has(request)) return now;
    if (!x) throw new CityError("unknown");
    const cost = stepCost(now, x);
    if (cost === null) throw new CityError("top_level");
    if (waitsForOthers(now, x)) throw new CityError("city_level");
    if (!hasCopies(now, x)) throw new CityError("insufficient_copies");
    if (kept.coins < cost) throw new CityError("insufficient_coins");
    const i = CAPSULES[city]!.indexOf(vessel);
    asked.add(request); kept.coins -= cost; kept.copies[city]![i]! -= stepCopies(now, x)!; kept.levels[city]![i]!++;
    return sample.mine(city);
  },
};

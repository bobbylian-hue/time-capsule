// Map builder R3 (docs/design/map-builder.md, "R3 City Hunts"): City Hunts built on the admin city map.
// Every call goes to a server function that checks the role and logs the change; the sample lets the screens be
// built and checked before the backend is live.
import { ADMIN_SAMPLE, rpc } from "./admin";
import { onSampleUndo, sampleLog } from "./adminSample";
import { distanceMeters } from "./data";
import { ON_FOOT_HUNT_BACKEND } from "./onFootFlag";

/** Turn on once Codex's R3 functions are live. */
export const MAP_BUILDER_R3_BACKEND = true;
/** Whether R3 shows: with the live functions, or on the development sample. */
export const MAP_BUILDER_R3 = MAP_BUILDER_R3_BACKEND || ADMIN_SAMPLE;

/** draft: admin only. staff: on Journey for admin members only. live: everyone. */
export type HuntStatus = "draft" | "staff" | "live";
export type HuntQuestType = "arrive" | "question" | "price" | "catch" | "landmark";
export type CityHuntRow = {
  id: string; name_zh: string; name_en: string; status: HuntStatus;
  landmark: { id: string; name_zh: string; name_en: string };
  quest_count: number; players_today: number; finishes: number; starts_at: string; ends_at: string;
};
/** One quest. Question and price quests copy a published question from the bank (pool_id); their text comes back to show. */
export type AdminHuntQuest = {
  id?: string; ordinal: number; type: HuntQuestType; lat: number; lng: number; name_zh: string; name_en: string;
  pool_id: string | null; catch_count: number | null;
  question?: { prompt_zh: string; prompt_en: string } | null;
  price?: { place_zh: string; place_en: string; prompt_zh: string; prompt_en: string } | null;
};
export type HuntFunnel = { joined: number; checked_in: number; quests: { id: string; done: number }[]; finished: number; median_s: number | null };
export type CityHunt = {
  id: string; region: string; name_zh: string; name_en: string; status: HuntStatus; was_live: boolean;
  starts_at: string; ends_at: string; time_limit_min: number; reward_xp: number; reward_gold: number; repeat_xp: number;
  landmark_id: string; area: { lat: number; lng: number; radius_m: number };
  keeper: { lat: number; lng: number; spot_zh: string; spot_en: string };
  quests: AdminHuntQuest[]; funnel: HuntFunnel | null;
  /** Release 3; older servers send none (a challenge, in any order, 100 m). */
  style?: "challenge" | "orienteering"; route_mode?: "any" | "ordered"; pickup_radius_m?: number;
};
/** What Save sends: everything but the server's own fields. */
export type CityHuntDraft = Omit<CityHunt, "id" | "region" | "status" | "was_live" | "funnel"> & { id: string | null };

export const AREA_MIN_M = 300, AREA_MAX_M = 3000, AREA_DEFAULT_M = 1000, MAX_QUESTS = 12;
export const HUNT_DEFAULTS = { time_limit_min: 60, reward_xp: 300, reward_gold: 5, repeat_xp: 50 };
/** ends_at for a hunt that's open every day. */
export const OPEN_DAILY = "infinity";
export const isOpenDaily = (endsAt: string) => endsAt === OPEN_DAILY || !Number.isFinite(Date.parse(endsAt)) || Date.parse(endsAt) > Date.parse("9000-01-01");

/** The things Save can be refused for, checked here first so the form says why before asking the server. */
export type HuntProblem = "no_landmark" | "outside_area" | "no_quests" | "too_many_quests" | "landmark_quest" | "names" | "pool" | "flags_only";
export function huntProblems(h: CityHuntDraft): HuntProblem[] {
  const out: HuntProblem[] = [];
  if (!h.landmark_id) out.push("no_landmark");
  if (!h.name_zh.trim() || !h.name_en.trim() || !h.keeper.spot_zh.trim() || !h.keeper.spot_en.trim()) out.push("names");
  const inside = (p: { lat: number; lng: number }) => distanceMeters(h.area.lat, h.area.lng, p.lat, p.lng) <= h.area.radius_m;
  if (!inside(h.keeper) || h.quests.some((q) => !inside(q))) out.push("outside_area");
  if (!h.quests.length) out.push("no_quests");
  if (h.quests.length > MAX_QUESTS) out.push("too_many_quests");
  // Orienteering is flags only, with no fight at the end; a challenge finishes on its one Landmark quest.
  if (h.style === "orienteering") { if (h.quests.some((q) => q.type !== "arrive")) out.push("flags_only"); }
  else if (h.quests.filter((q) => q.type === "landmark").length !== 1) out.push("landmark_quest");
  if (h.quests.some((q) => (q.type === "question" || q.type === "price") && !q.pool_id)) out.push("pool");
  return out;
}

/** A new hunt around a Landmark: the area centred on it, the Keeper a little south, and its landmark quest. */
export function newHunt(landmark: { id: string; lat: number; lng: number; name_zh: string; name_en: string }, area: { zh: string; en: string }): CityHuntDraft {
  return {
    id: null, name_zh: `${area.zh}城市定向`, name_en: `${area.en} City Hunt`, starts_at: new Date().toISOString(), ends_at: OPEN_DAILY,
    ...HUNT_DEFAULTS, landmark_id: landmark.id, area: { lat: landmark.lat, lng: landmark.lng, radius_m: AREA_DEFAULT_M },
    keeper: { lat: landmark.lat - 0.0018, lng: landmark.lng, spot_zh: "", spot_en: "" },
    quests: [{ ordinal: 1, type: "landmark", lat: landmark.lat, lng: landmark.lng, name_zh: landmark.name_zh, name_en: landmark.name_en, pool_id: null, catch_count: null }],
  };
}
/** The hunt in the other style. Its Landmark quest becomes a flag at the same place, and comes back with the challenge. */
export function withStyle(h: CityHuntDraft, style: "challenge" | "orienteering", landmark?: { id: string; lat: number; lng: number; name_zh: string; name_en: string }): CityHuntDraft {
  if (style === "orienteering") return { ...h, style, quests: h.quests.map((q) => q.type === "landmark" ? { ...q, type: "arrive" } : q) };
  if (!landmark || h.quests.some((q) => q.type === "landmark")) return { ...h, style };
  const there = h.quests.findIndex((q) => q.type === "arrive" && q.lat === landmark.lat && q.lng === landmark.lng);
  const quests = there >= 0 ? h.quests.map((q, i) => i === there ? { ...q, type: "landmark" as const } : q)
    : [...h.quests, { ordinal: h.quests.length + 1, type: "landmark" as const, lat: landmark.lat, lng: landmark.lng, name_zh: landmark.name_zh, name_en: landmark.name_en, pool_id: null, catch_count: null }];
  return { ...h, style, quests };
}
export const draftOf = (h: CityHunt): CityHuntDraft => {
  const { region: _r, status: _s, was_live: _w, funnel: _f, ...rest } = h;
  return rest;
};
/** The quest where most players stop: the biggest drop from the step before it. Null without a funnel or drop. */
export function biggestDrop(f: HuntFunnel | null): string | null {
  if (!f) return null;
  let prev = f.checked_in, worst: string | null = null, most = 0;
  for (const q of f.quests) { const drop = prev - q.done; if (drop > most) { most = drop; worst = q.id; } prev = q.done; }
  return worst;
}

export const cityHuntAdmin = {
  list: (region: string): Promise<CityHuntRow[]> => ADMIN_SAMPLE ? sample.list(region) : rpc("admin_city_hunts", { p_region: region }),
  get: (id: string): Promise<CityHunt> => ADMIN_SAMPLE ? sample.get(id) : rpc("admin_city_hunt", { p_id: id }),
  save: (region: string, h: CityHuntDraft, status: HuntStatus | null): Promise<CityHunt> => {
    const { id, quests, ...rest } = h;
    const { style: _s, route_mode: _r, pickup_radius_m: _p, ...older } = rest;
    // The server only learns the Release 3 choices once its functions take them.
    const hunt = ON_FOOT_HUNT_BACKEND ? rest : older;
    return ADMIN_SAMPLE ? sample.save(region, h, status)
      : rpc("admin_city_hunt_save", { p_id: id, p_region: region, p_hunt: hunt, p_quests: quests.map((q, i) => ({ ...q, ordinal: i + 1, points: 0 })), p_status: status, p_note: null });
  },
  setStatus: (id: string, status: HuntStatus): Promise<CityHunt> =>
    ADMIN_SAMPLE ? sample.setStatus(id, status) : rpc("admin_city_hunt_set_status", { p_id: id, p_status: status, p_note: null }),
  remove: (id: string): Promise<void> => ADMIN_SAMPLE ? sample.remove(id) : rpc("admin_city_hunt_delete", { p_id: id, p_note: null }),
  resetMine: (id: string): Promise<void> => ADMIN_SAMPLE ? sample.resetMine(id) : rpc("admin_city_hunt_reset_mine", { p_id: id }),
};

// ---------- development sample ----------
const pause = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 250));
const fail = (code: string): never => { throw new Error(code); };
const q = (ordinal: number, type: HuntQuestType, lat: number, lng: number, zh: string, en: string, extra: Partial<AdminHuntQuest> = {}): AdminHuntQuest =>
  ({ id: `q-${zh}-${ordinal}`, ordinal, type, lat, lng, name_zh: zh, name_en: en, pool_id: null, catch_count: null, ...extra });
const SAMPLE: CityHunt[] = [
  { id: "xinyi-2026-11", region: "taipei", name_zh: "信義城市定向", name_en: "Xinyi City Hunt", status: "live", was_live: true,
    starts_at: "2026-11-10T00:00:00Z", ends_at: OPEN_DAILY, ...HUNT_DEFAULTS, landmark_id: "lm-101",
    area: { lat: 25.0339, lng: 121.5645, radius_m: 1000 }, keeper: { lat: 25.037546, lng: 121.562754, spot_zh: "市府廣場", spot_en: "Civic Square" },
    quests: [
      q(1, "arrive", 25.0360, 121.5605, "國父紀念館東門", "Sun Yat-sen Hall east gate"),
      q(2, "question", 25.0352, 121.5668, "四四南村", "Four Four South Village", { pool_id: "pool-44",
        question: { prompt_zh: "四四南村原本是哪一種村落？", prompt_en: "What kind of village was Four Four South Village?" } }),
      q(3, "price", 25.0398, 121.5676, "松菸誠品", "Songyan Eslite", { pool_id: "pool-songyan",
        price: { place_zh: "松菸誠品咖啡", place_en: "Songyan Eslite café", prompt_zh: "一杯拿鐵多少錢？", prompt_en: "How much is a latte?" } }),
      q(4, "catch", 25.0322, 121.5612, "信義廣場", "Xinyi Square", { catch_count: 3 }),
      q(5, "landmark", 25.033667, 121.56481, "台北101", "Taipei 101"),
    ],
    funnel: { joined: 48, checked_in: 41, quests: [{ id: "q-國父紀念館東門-1", done: 38 }, { id: "q-四四南村-2", done: 35 }, { id: "q-松菸誠品-3", done: 22 }, { id: "q-信義廣場-4", done: 20 }, { id: "q-台北101-5", done: 17 }], finished: 16, median_s: 2940 } },
  { id: "senado-2026-11", region: "macau", name_zh: "議事亭城市定向", name_en: "Senado City Hunt", status: "live", was_live: true,
    starts_at: "2026-11-10T00:00:00Z", ends_at: OPEN_DAILY, ...HUNT_DEFAULTS, time_limit_min: 45, landmark_id: "lm-senado",
    area: { lat: 22.1937, lng: 113.5399, radius_m: 800 }, keeper: { lat: 22.1912, lng: 113.5418, spot_zh: "區華利前地", spot_en: "Jorge Álvares Square" },
    quests: [q(1, "arrive", 22.1972, 113.5409, "大三巴牌坊", "Ruins of St. Paul's"), q(2, "catch", 22.1950, 113.5385, "板樟堂前地", "St. Dominic's Square", { catch_count: 3 }),
      q(3, "landmark", 22.193683, 113.53989, "議事亭前地噴水池", "Senado Square fountain")],
    funnel: { joined: 12, checked_in: 10, quests: [{ id: "q-大三巴牌坊-1", done: 9 }, { id: "q-板樟堂前地-2", done: 6 }, { id: "q-議事亭前地噴水池-3", done: 6 }], finished: 6, median_s: 2100 } },
  { id: "hkust-2026-11", region: "hong-kong", name_zh: "科大城市定向", name_en: "HKUST City Hunt", status: "live", was_live: true,
    starts_at: "2026-11-10T00:00:00Z", ends_at: OPEN_DAILY, ...HUNT_DEFAULTS, landmark_id: "lm-hkust",
    area: { lat: 22.3370, lng: 114.2635, radius_m: 700 }, keeper: { lat: 22.3368, lng: 114.2638, spot_zh: "LG7 草地", spot_en: "LG7 Lawn" },
    quests: [q(1, "catch", 22.3362, 114.2648, "海濱長廊", "Waterfront Promenade", { catch_count: 3 }), q(2, "landmark", 22.3374255, 114.2629606, "科大日晷", "HKUST Sundial")],
    funnel: { joined: 9, checked_in: 9, quests: [{ id: "q-海濱長廊-1", done: 7 }, { id: "q-科大日晷-2", done: 5 }], finished: 5, median_s: 1680 } },
];
const LANDMARK_NAMES: Record<string, { zh: string; en: string }> = {
  "lm-101": { zh: "台北101", en: "Taipei 101" }, "lm-senado": { zh: "議事亭前地噴水池", en: "Senado Square fountain" },
  "lm-hkust": { zh: "科大日晷", en: "HKUST Sundial" }, "lm-clock": { zh: "尖沙咀鐘樓", en: "TST Clock Tower" }, "lm-merlion": { zh: "魚尾獅", en: "Merlion" },
};
let hunts = SAMPLE;
/** What Activity keeps, shaped like the server's: the hunt with its status under hunt. */
const snap = (h: CityHunt | undefined) => h ? { hunt: { ...h, quests: undefined, funnel: undefined }, quests: h.quests, was_live: h.was_live } : null;
const logHunt = (action: string, before: CityHunt | undefined, after: CityHunt | undefined) => {
  const h = (after ?? before)!;
  sampleLog({ action, target_type: "city_hunt", target_id: h.id, target_label: h.name_en, before: snap(before), after: snap(after), note: null });
};
onSampleUndo("city_hunt", (row) => {
  if (!["city_hunt.save", "city_hunt.status", "city_hunt.delete"].includes(row.action)) fail("not_undoable");
  const before = row.before as ReturnType<typeof snap>;
  const now = hunts.find((h) => h.id === row.target_id);
  if (!before) { hunts = hunts.filter((h) => h.id !== row.target_id); return; }
  // Once a hunt has been Live it stays counted as having been Live.
  const back: CityHunt = { ...(before.hunt as unknown as CityHunt), quests: before.quests, funnel: now?.funnel ?? null, was_live: before.was_live || !!now?.was_live };
  if (back.status === "live" && hunts.some((x) => x.id !== back.id && x.region === back.region && x.status === "live")) fail("live_overlap");
  hunts = now ? hunts.map((h) => h.id === back.id ? back : h) : [...hunts, back];
});
const rowOf = (h: CityHunt): CityHuntRow => ({ id: h.id, name_zh: h.name_zh, name_en: h.name_en, status: h.status,
  landmark: { id: h.landmark_id, name_zh: LANDMARK_NAMES[h.landmark_id]?.zh ?? h.landmark_id, name_en: LANDMARK_NAMES[h.landmark_id]?.en ?? h.landmark_id },
  quest_count: h.quests.length, players_today: h.status === "live" ? Math.round((h.funnel?.joined ?? 0) / 6) : 0, finishes: h.funnel?.finished ?? 0,
  starts_at: h.starts_at, ends_at: h.ends_at });
const sample = {
  list: (region: string) => pause(hunts.filter((h) => h.region === region).map(rowOf)),
  get: (id: string) => pause(hunts.find((h) => h.id === id) ?? fail("not_found")),
  save: async (region: string, d: CityHuntDraft, status: HuntStatus | null) => {
    await pause(null);
    if (huntProblems(d).length) fail(huntProblems(d)[0]);
    const old = d.id ? hunts.find((h) => h.id === d.id) : undefined;
    const id = old?.id ?? `${region}-${d.name_en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${new Date().toISOString().slice(0, 7).replace("-", "")}`;
    const quests = d.quests.map((x, i) => ({ ...x, ordinal: i + 1, id: x.id ?? `q-new-${Date.now()}-${i}` }));
    const next: CityHunt = { ...d, id, region, quests, status: status ?? old?.status ?? "draft", was_live: old?.was_live ?? false,
      funnel: old?.funnel ? { ...old.funnel, quests: quests.map((x) => old.funnel!.quests.find((f) => f.id === x.id) ?? { id: x.id!, done: 0 }) } : null };
    if (next.status === "live" && hunts.some((x) => x.id !== id && x.region === region && x.status === "live")) fail("live_overlap");
    hunts = old ? hunts.map((h) => h.id === id ? next : h) : [...hunts, next];
    logHunt("city_hunt.save", old, next);
    return next;
  },
  setStatus: async (id: string, status: HuntStatus) => {
    await pause(null);
    const h = hunts.find((x) => x.id === id) ?? fail("not_found");
    if (status === "live" && hunts.some((x) => x.id !== id && x.region === h.region && x.status === "live")) fail("live_overlap");
    const next = { ...h, status, was_live: h.was_live || status === "live", funnel: h.funnel ?? (status === "live" ? { joined: 0, checked_in: 0, quests: h.quests.map((x) => ({ id: x.id!, done: 0 })), finished: 0, median_s: null } : null) };
    hunts = hunts.map((x) => x.id === id ? next : x);
    logHunt("city_hunt.status", h, next);
    return next;
  },
  remove: async (id: string) => {
    await pause(null);
    const h = hunts.find((x) => x.id === id) ?? fail("not_found");
    if (h.was_live) fail("was_live");
    hunts = hunts.filter((x) => x.id !== id);
    logHunt("city_hunt.delete", h, undefined);
  },
  resetMine: async (id: string) => {
    await pause(null);
    const h = hunts.find((x) => x.id === id) ?? fail("not_found");
    sampleLog({ action: "city_hunt.reset_mine", target_type: "city_hunt", target_id: id, target_label: h.name_en, before: null, after: null, note: null });
  },
};

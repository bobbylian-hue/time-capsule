// The demo's week (docs/design/weekly-walk.md): five short hunts at home, then Saturday's walk through places met on the
// way. Everything here is kept in memory and nothing calls the server, so reloading the page starts the week again.
// week.json is made from the item bank by scripts/weekly-walk/build_week.py.
import { CityError, canRaise, COPY_COSTS, COSTS, HUNT_COPIES, huntCopies, stepCopies, stepCost, type CityState } from "../../services/cityLevels";
import { CITIES, judge } from "../../services/cityPuzzle";
import type { Lesson, Word } from "../../services/mandarin";
import type { Run, SavedRoute } from "../../services/onFoot";
import type { Quest, QuestAnswer, QuestResult } from "../../services/quests";
import { MISS_POINTS, ranked, RIGHT_POINTS, TodaysHuntError, type TodaysHunt } from "../../services/todaysHunt";
import { COINS } from "../../services/waxBalls";
import type { HuntSource } from "../todaysHunt/TodaysHuntScreen";
import data from "./week.json";

export const ME = { set: "illus", id: "01" };
export type Spot = { lat: number; lng: number };
type RawLesson = Omit<Lesson, "done">;
type RawQuest = { quest_id: string; ordinal: number; type: string; name_zh: string; name_en: string; image: string; spot: number[]; path: number[][]; metres: number;
  catch_count?: number; walk?: number; question?: Quest["question"]; price?: Quest["price"]; lesson?: RawLesson; secret?: { choice?: number; usd?: number; local?: number } };
type RawStop = { id: string; n: number; ask: "question" | "spin" | "lesson" | "game"; name_zh: string; name_en: string; image: string; spot: number[]; path?: number[][]; metres?: number; quest?: string; scene?: string; lesson?: RawLesson };
const WEEK = data as unknown as { days: { title_zh: string; title_en: string; quests: RawQuest[] }[]; walk: { title_zh: string; title_en: string; metres: number; stops: RawStop[] } };

export const TAIPEI = CITIES.find((c) => c.id === "taipei")!;
export const DAYS = WEEK.days;
export const WALK = WEEK.walk;
/** Saturday comes after the five days at home. */
export const SATURDAY = DAYS.length;
const spotOf = ([lat, lng]: number[]): Spot => ({ lat: lat!, lng: lng! });
const all = DAYS.flatMap((d) => d.quests);
const questOf = (q: RawQuest): Quest => ({
  quest_id: q.quest_id, ordinal: q.ordinal, type: q.type as Quest["type"], location_lat: q.spot[0]!, location_lng: q.spot[1]!, name_zh: q.name_zh, name_en: q.name_en,
  image: q.image, points: RIGHT_POINTS, done: false, locked: false, color: "blue", question: q.question, price: q.price && { ...q.price }, catch_count: q.catch_count,
  lesson: q.lesson && { ...q.lesson, done: false },
} as Quest);

// ---- what you have done this week ----
type Day = { quests: Quest[]; earned: number[]; finished: boolean; from: number | null; took: number | null };
const freshDay = (d: number): Day => ({ quests: DAYS[d]!.quests.map(questOf), earned: [0, 0, 0], finished: false, from: null, took: null });
const CAPSULES = ["bubble-tea", "pineapple-cake", "teapot", "sky-lantern", "bamboo-tower", "north-gate"];
const fresh = () => ({
  days: DAYS.map((_, d) => freshDay(d)), /** Quests really played, not jumped over. */ played: new Set<string>(), words: new Map<string, Word>(), mine: null as SavedRoute | null,
  city: { city_id: TAIPEI.id, costs: COSTS, copy_costs: COPY_COSTS, coins: 0, capsules: CAPSULES.map((vessel_id) => ({ vessel_id, level: 1, copies: 0 })) } as CityState,
});
let kept = fresh();
export const resetWeek = () => { kept = fresh(); };
export const isDone = (d: number) => d === SATURDAY ? !!kept.mine : kept.days[d]!.finished;
/** The first day still to play; past Saturday when the week is over. */
export const today = () => { const d = DAYS.findIndex((_, i) => !isDone(i)); return d >= 0 ? d : isDone(SATURDAY) ? SATURDAY + 1 : SATURDAY; };
export const playedAtHome = (questId?: string) => !!questId && kept.played.has(questId);
export const myWalk = () => kept.mine;
export const words = () => [...kept.words.values()];
const learn = (l: RawLesson) => { for (const id of l.answer) { const w = l.words.find((x) => x.id === id); if (w) kept.words.set(id, w); } };
const pay = () => {
  const more = new Set(huntCopies(kept.city));
  kept.city = { ...kept.city, coins: (kept.city.coins ?? 0) + COINS.todaysHunt, capsules: kept.city.capsules.map((c) => more.has(c.vessel_id) ? { ...c, copies: (c.copies ?? 0) + HUNT_COPIES } : c) };
};
/** Demo only: counts every day before this one as played, so you can jump straight to it. */
export function skipTo(day: number) {
  for (let d = 0; d < Math.min(day, SATURDAY); d++) {
    if (kept.days[d]!.finished) continue;
    const k = kept.days[d]!;
    k.quests = k.quests.map((q) => { if (q.lesson) learn(q.lesson); return { ...q, done: true, lesson: q.lesson && { ...q.lesson, done: true } }; });
    k.earned = [RIGHT_POINTS, RIGHT_POINTS, RIGHT_POINTS]; k.finished = true;
    pay();
  }
}

export const demoCity = {
  ids: [TAIPEI.id],
  mine: async (): Promise<CityState> => kept.city,
  raise: async (_: string, vessel: string): Promise<CityState> => {
    const c = kept.city, x = c.capsules.find((k) => k.vessel_id === vessel);
    if (!x || !canRaise(c, x)) throw new CityError("insufficient_coins");
    kept.city = { ...c, coins: (c.coins ?? 0) - stepCost(c, x)!, capsules: c.capsules.map((k) => k === x ? { ...k, level: k.level + 1, copies: (k.copies ?? 0) - stepCopies(c, x)! } : k) };
    return kept.city;
  },
};

/** One day at home, answered here instead of by the server. */
export function daySource(d: number, keeper: string): HuntSource {
  const day = () => kept.days[d]!;
  const score = () => day().earned.reduce((a, b) => a + b, 0);
  const view = (): TodaysHunt => ({ date: `demo-${d}`, quests: day().quests.map((q) => ({ ...q, price: q.price && { ...q.price } })), score: score(), finished: day().finished, streak: DAYS.filter((_, i) => isDone(i)).length });
  return {
    avatar: ME, today: async () => view(),
    start: async () => { day().from ??= Date.now(); },
    attempt: async (_, ordinal, answer: QuestAnswer): Promise<QuestResult> => {
      const k = day(), i = ordinal - 1, q = k.quests[i], secret = DAYS[d]!.quests[i]?.secret;
      if (!q || q.done) throw new TodaysHuntError("already_done");
      const finish = (ok: boolean, extra: Partial<QuestResult> = {}): QuestResult => {
        const points = ok ? RIGHT_POINTS : MISS_POINTS;
        k.quests = k.quests.map((x) => x === q ? { ...x, done: true } : x);
        k.earned[i] = points; kept.played.add(q.quest_id);
        if (!k.finished && k.quests.every((x) => x.done)) { k.finished = true; k.took = k.from ? Math.round((Date.now() - k.from) / 1000) : null; pay(); }
        return { ok, done: true, points, ...extra };
      };
      if (q.type === "question") return finish(answer.choice === secret!.choice, { correct_answer: { choice: secret!.choice! } });
      if (q.type === "price") {
        if (!answer.usd || !(answer.usd > 0)) throw new TodaysHuntError("bad_answer");
        const mark = judge(answer.usd, secret!.usd!), correct_answer = { usd: secret!.usd!, local_amount: secret!.local! };
        if (mark.hint === "solved") return finish(true, { correct_answer });
        q.price!.tries_left -= 1;
        return q.price!.tries_left <= 0 ? finish(false, { hint: mark.hint, tries_left: 0, correct_answer }) : { ok: false, done: false, points: 0, hint: mark.hint, tries_left: q.price!.tries_left };
      }
      return finish((answer.caught ?? 0) >= (q.catch_count ?? 3));
    },
    board: async () => ranked([
      { name: "", avatar: null, score: score(), finished: true, you: true, time_s: day().took },
      ...CREW.map((c, i) => ({ name: c.name || keeper, avatar: face(c.pic), score: [30, 22, 30][(i + d) % 3]!, finished: true, you: false, time_s: 96 + 37 * ((i * 2 + d) % 5) })),
    ]),
    lesson: (q) => q?.lesson && !q.lesson.done && !q.done ? q.lesson : null,
    lessonDone: async (_, ordinal, lesson) => { learn(lesson); const k = day(); k.quests = k.quests.map((q) => q.ordinal === ordinal && q.lesson ? { ...q, lesson: { ...q.lesson, done: true } } : q); },
    path: (to) => DAYS[d]!.quests.find((q) => q.quest_id === to.quest_id)?.path.slice(1, -1).map(spotOf),
  };
}

// ---- Saturday ----
export type WalkStop = { id: string; n: number; ask: RawStop["ask"]; name_zh: string; name_en: string; image: string; at: Spot; /** The streets from the stop before, both ends included. */ path: Spot[]; metres: number; scene?: string;
  lesson?: Lesson; quest?: Quest; answer?: number };
export const STOPS: WalkStop[] = WALK.stops.map((s) => {
  const met = s.quest ? all.find((q) => q.quest_id === s.quest) : undefined;
  return { id: s.id, n: s.n, ask: s.ask, name_zh: s.name_zh, name_en: s.name_en, image: s.image, at: spotOf(s.spot), path: (s.path ?? []).map(spotOf), metres: s.metres ?? 0, scene: s.scene,
    lesson: s.lesson && { ...s.lesson, done: false }, quest: met && { ...questOf(met), ordinal: s.n, lesson: undefined }, answer: met?.secret?.choice };
});
/** The stops of Saturday's walk met so far: every day at home adds the next one. */
export const metStops = () => isDone(SATURDAY) ? STOPS : STOPS.filter((s) => { const d = DAYS.findIndex((x) => x.quests.some((q) => q.walk === s.n)); return d >= 0 && isDone(d); });

/** An easy walk with a look around. */
export const PACE = 1.25;
/** About how long the walk takes, with a stop at every pin. */
export const WALK_MINUTES = Math.round((WALK.metres / PACE + STOPS.length * 40) / 300) * 5;
const face = (pic: string) => pic === "keeper" ? { set: "keeper" } : { set: "illus", id: pic };
const CREW = [
  { id: "keeper", name: "", pic: "keeper", pace: 1.3, rest: [20, 28, 24, 30, 26, 22] },
  { id: "kai", name: "Kai", pic: "05", pace: 1.62, rest: [30, 120, 95, 40, 150, 60] },
  { id: "lin", name: "Lin", pic: "03", pace: 1.12, rest: [25, 30, 35, 20, 35, 40] },
];
type Point = SavedRoute["points"][number];
/** The points of one leg, `from` seconds into the run at a steady pace. */
export function legPoints(stop: WalkStop, from: number, pace: number): Point[] {
  const k = Math.cos(stop.at.lat * Math.PI / 180) * 111320, far = [0];
  for (let i = 1; i < stop.path.length; i++) { const a = stop.path[i - 1]!, b = stop.path[i]!; far.push(far[i - 1]! + Math.hypot((a.lng - b.lng) * k, (a.lat - b.lat) * 110540)); }
  const whole = far[far.length - 1] || 1, took = stop.metres / pace;
  return stop.path.map((p, i) => ({ t: from + took * far[i]! / whole, ...p }));
}
/** A run from what each stop took: `rest[i]` seconds at stop i, walking at `pace` in between. */
export function runOf(who: { id: string; name: string; pic: string; pace: number; rest: number[] }): SavedRoute {
  const points: Point[] = [], punches: SavedRoute["punches"] = [];
  let t = 0;
  STOPS.forEach((s, i) => {
    if (i) { points.push(...legPoints(s, t, who.pace)); t += s.metres / who.pace; } else points.push({ t: 0, ...s.at });
    t += who.rest[i]!;
    punches.push({ quest_id: s.id, t });
    points.push({ t, ...s.at });
  });
  return { id: `demo-${who.id}`, user: who.id, name: who.name, avatar: face(who.pic), you: who.id === "me", duration_s: Math.round(t), points, punches };
}
/** Your walk, from the time you really took at each stop. */
export const finishWalk = (rest: number[]) => { if (!kept.mine) pay(); kept.mine = runOf({ id: "me", name: "", pic: "01", pace: PACE, rest }); return kept.mine; };
export const race = (keeper: string): { run: Run; list: SavedRoute[] } => {
  const lat = STOPS.map((s) => s.at.lat), lng = STOPS.map((s) => s.at.lng), mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  const others = CREW.map((c) => runOf(c.id === "keeper" ? { ...c, name: keeper } : c)).sort((a, b) => a.duration_s - b.duration_s);
  return {
    run: { kind: "city", id: "demo-walk", name_zh: WALK.title_zh, name_en: WALK.title_en, started_at: null, ends_at: null, finished_at: null, area: { lat: mid(lat), lng: mid(lng), radius_m: 1200 }, style: "challenge", ordered: true,
      stops: STOPS.map((s) => ({ id: s.id, n: s.n, name_zh: s.name_zh, name_en: s.name_en, lat: s.at.lat, lng: s.at.lng, at: null, type: ({ question: "question", lesson: "question", spin: "arrive", game: "catch" } as const)[s.ask] })) },
    list: kept.mine ? [kept.mine, ...others] : others,
  };
};

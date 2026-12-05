// The catch quest as a dungeon at its pin (docs/design/city-orienteering.md, Part D2). The fight is played on
// the device; the server only checks the start (at the pin, run on) and the finish (not too fast, still there).
import { supabase } from "./supabase";
import { QuestError } from "./cityHuntQuests";
import { QUEST_ERRORS, type QuestResult } from "./quests";

/** Codex's held D2 migration adds quest_dungeon_start and quest_dungeon_finish; until then development uses a stand-in. */
export const QUEST_DUNGEON_BACKEND = false;
export const QUEST_DUNGEON = QUEST_DUNGEON_BACKEND || (typeof __DEV__ !== "undefined" && __DEV__);

export type DungeonContext = "private_hunt" | "route" | "city_hunt";
export type DungeonWhere = { context: DungeonContext; quest_id: string; capsule_id?: string; lat: number; lng: number; accuracy: number | null };
export type DungeonStart = { attempt_id: string; min_seconds: number };

type RpcResult = { data: unknown; error: { message?: string } | null };
const rpc = (fn: string, args: Record<string, unknown>): Promise<RpcResult> =>
  (supabase as unknown as { rpc: (f: string, a: Record<string, unknown>) => Promise<RpcResult> }).rpc(fn, args);
const fail = (error: { message?: string } | null) => {
  if (error) throw new QuestError(QUEST_ERRORS.find((c) => error.message?.includes(c)) ?? "unknown");
};

/** Development stand-in: an attempt per start, and a win pays the quest's points once. */
const sample = new Map<string, { quest: string; points: number }>();
const sampleDone = new Set<string>();

export const questDungeon = {
  async start(where: DungeonWhere, points: number): Promise<DungeonStart> {
    if (!QUEST_DUNGEON_BACKEND) {
      if (sampleDone.has(where.quest_id)) throw new QuestError("already_done");
      const attempt_id = `dev-${where.quest_id}-${Date.now()}`;
      sample.set(attempt_id, { quest: where.quest_id, points });
      return { attempt_id, min_seconds: 0 };
    }
    const { data, error } = await rpc("quest_dungeon_start", { payload: where });
    fail(error); return data as DungeonStart;
  },
  async finish(attempt_id: string, won: boolean, at: { lat: number; lng: number; accuracy: number | null }): Promise<QuestResult> {
    if (!QUEST_DUNGEON_BACKEND) {
      const run = sample.get(attempt_id);
      sample.delete(attempt_id);
      if (!run || !won) return { ok: false, done: false, points: 0 };
      sampleDone.add(run.quest);
      return { ok: true, done: true, points: run.points };
    }
    const { data, error } = await rpc("quest_dungeon_finish", { payload: { attempt_id, won, ...at } });
    fail(error); return data as QuestResult;
  },
};

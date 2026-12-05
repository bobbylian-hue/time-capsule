// The dungeon switch on its own, so screens and strings can read it without loading Supabase.
/** Codex's held D2 migration adds quest_dungeon_start and quest_dungeon_finish; until then development uses a stand-in. */
export const QUEST_DUNGEON_BACKEND = false;
export const QUEST_DUNGEON = QUEST_DUNGEON_BACKEND || (typeof __DEV__ !== "undefined" && __DEV__);

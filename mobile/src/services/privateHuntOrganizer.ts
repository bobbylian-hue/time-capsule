// The organizer's side of a private hunt (docs/design/city-orienteering.md, Part B): create a hunt, put
// its quest pins on the map, publish it as a code, then review how people are doing.
// Organizers use the server functions. Nothing here grants any game reward.
import { supabase } from "./supabase";
import {
  PrivateHuntError, byRank, errorCode, cleanCode, pickupRadius, totalPoints,
  type GuideMode, type LeaderRow, type PrivateHuntQuestType, type PlayMode, type PrivateHunt, type Quest,
} from "./privateHunt";
import { GROUP_EVENT_BACKEND } from "./groupEventFlag";
import { GAME_ACTION_RADIUS_M } from "./game";
import { ON_FOOT_HUNT_BACKEND } from "./onFootFlag";
import type { QuestKind } from "./quests";
import { landmarkNear, ROUTE_LIMITS, type PoolItem } from "./routes";

/** The kinds a quest can be saved as. The five shared kinds come with HL-C3; spin, puzzle and restore are older saves. */
export type EditorQuestType = PrivateHuntQuestType | QuestKind;

export type HuntStatus = "draft" | "published" | "closed";
/** Who runs a hunt: its owner, or a co-admin the owner added (Part D1). */
export type HuntRole = "owner" | "co_admin";
/** A hunt as its owner sees it: the player's view plus what only the owner may know. */
export type OwnedHunt = PrivateHunt & { status: HuntStatus; joined: number; role?: HuntRole };
/** A co-admin of a hunt, shown with their profile picture. */
export type CoAdmin = { user: string; name: string; avatar?: Record<string, unknown> | null; added_at?: string };
/** Part D1 tools (order, reset, co-admins) need Codex's held migration; until then development uses a stand-in. */
export const ORGANIZER_TOOLS_BACKEND = true;
export const ORGANIZER_TOOLS = ORGANIZER_TOOLS_BACKEND || (typeof __DEV__ !== "undefined" && __DEV__);
/** The organizer's pickup circle. Off until the backend stores it and every check follows it; on in development. */
export const PICKUP_RADIUS_BACKEND = true;
export const PICKUP_RADIUS_EDIT = PICKUP_RADIUS_BACKEND || (typeof __DEV__ !== "undefined" && __DEV__);
/** At most this many co-admins per hunt; the server enforces it too. */
export const MAX_CO_ADMINS = 3;
/** The editable details of a hunt, without its quests. The area is derived, never typed in. */
export type HuntDraft = {
  name: string; description: string; cover: string | null;
  route_mode: "any" | "ordered";
  leaderboard_visible: boolean;
  starts_at: string; ends_at: string;
  time_limit_min: number | null;
  /** Fixed: the guide waits at guide_lat/lng. Near: the guide appears beside each player, with no spot of its own. */
  guide_mode: GuideMode; guide_lat: number | null; guide_lng: number | null;
  /** How close players must be to act on a quest pin or a fixed guide: PICKUP_RADIUS, 100 m unless set smaller. */
  pickup_radius_m: number;
  /** From home or on foot, and when the event's group capsule opens (null: no capsule). */
  play_mode: PlayMode; capsule_open_at: string | null;
  /** On foot only: City Challenge, or Orienteering, which only has arrive quests. */
  style: "challenge" | "orienteering";
};
/** What a From home hunt can ask: nothing that needs you to be there. */
export const HOME_KINDS = ["arrive", "question", "price"] as const;
const playsFromHome = (w: Pick<QuestDraft, "quest_type" | "arrive_check">) =>
  w.quest_type === "puzzle" || ((HOME_KINDS as readonly string[]).includes(w.quest_type) && !(w.quest_type === "arrive" && w.arrive_check === "gps_qr"));
/** One quest being edited. `answer` only ever travels organizer → server, never back to players. */
export type QuestDraft = {
  id?: string; ordinal: number; name: string;
  /** Null for a catch quest, which has no spot. */
  location_lat: number | null; location_lng: number | null;
  /** Catch quests only: how many Corrupted Capsules to catch inside the hunt area. */
  catch_count?: number | null;
  quest_type: EditorQuestType; points: number; description: string;
  /** Question and price quests from the city pool. A question without one is the organizer's own (saved as a puzzle). */
  pool?: PoolItem | null;
  /** Arrive quests check GPS, or GPS plus a QR code the organizer prints and leaves at the spot. */
  arrive_check: "gps" | "gps_qr";
  /** Issued by the server once a GPS + QR quest is saved; the printed code carries it. Only the organizer sees it. */
  qr_token?: string;
  /** A template ("tpl:park", the default) or the organizer's own photo; it fills the quest's pin on the map. */
  image?: string | null;
  puzzle_kind: "text" | "choice"; choices: string[]; answer: string;
};
export type Review = {
  members: LeaderRow[];
  stats: { joined: number; finished: number; per_quest: { id: string; done: number }[] };
};

/** The limits in "Rules and safety"; the server enforces them too. */
export const LIMITS = {
  quests: 30, participants: 500, unfinishedHunts: 3,
  name: 60, description: 500, answer: 80, choices: 6, points: 999, catches: 20,
} as const;

/** The link an organizer shares. The app and the website both open it. */
export const shareLink = (code: string) => `https://time-capsule-pi-two.vercel.app/hunt/${cleanCode(code)}`;
export const appLink = (code: string) => `timecapsule://hunt/${cleanCode(code)}`;

/**
 * A hunt is as wide as the quests in it, so the organizer never guesses a radius. The centre is the
 * middle of the spread and the radius reaches the furthest quest with a little room to spare.
 */
export function huntArea(quests: { lat: number; lng: number }[]): { lat: number; lng: number; radius_m: number } {
  const placed = quests.filter((w) => w.lat || w.lng);
  if (!placed.length) return { lat: 0, lng: 0, radius_m: 0 };
  const lat = placed.reduce((sum, w) => sum + w.lat, 0) / placed.length;
  const lng = placed.reduce((sum, w) => sum + w.lng, 0) / placed.length;
  const far = Math.max(...placed.map((w) => metres(lat, lng, w.lat, w.lng)));
  return { lat, lng, radius_m: Math.round(Math.max(200, far * 1.25)) };
}
const metres = (aLat: number, aLng: number, bLat: number, bLng: number) => {
  const north = (bLat - aLat) * 110_540;
  const east = (bLng - aLng) * 111_320 * Math.cos(aLat * Math.PI / 180);
  return Math.hypot(north, east);
};

export const nextOrdinal = (quests: { ordinal: number }[]) =>
  quests.reduce((top, w) => Math.max(top, w.ordinal), 0) + 1;

/** What still has to be filled in before a hunt can go out. Empty means it is ready. */
export type Problem = "name" | "quests" | "window" | "pastEnd" | "tooManyQuests" | "guideArea" | "homeQuests" | "capsuleDate" | "flagsOnly";
type ProblemQuest = Pick<QuestDraft, "location_lat" | "location_lng"> & Partial<Pick<QuestDraft, "quest_type" | "arrive_check">>;
export function huntProblems(draft: HuntDraft, quests: ProblemQuest[]): Problem[] {
  const problems: Problem[] = [];
  if (!draft.name.trim()) problems.push("name");
  if (!quests.length) problems.push("quests");
  // A guide who appears near players needs an area to appear in, and only quest pins make one.
  else if (draft.guide_mode !== "fixed" && !quests.some(hasSpot)) problems.push("guideArea");
  if (quests.length > LIMITS.quests) problems.push("tooManyQuests");
  // A private hunt always ends: the server refuses "infinity" (only daily City Hunts run without an end).
  const end = new Date(draft.ends_at).getTime();
  if (!Number.isFinite(end) || end <= new Date(draft.starts_at).getTime()) problems.push("window");
  // The server keeps an end that has already passed only on a hunt nobody can edit any more.
  else if (end <= Date.now()) problems.push("pastEnd");
  if (draft.play_mode === "from_home" && quests.some((w) => w.quest_type && !playsFromHome({ quest_type: w.quest_type, arrive_check: w.arrive_check ?? "gps" }))) problems.push("homeQuests");
  if (draft.play_mode === "on_foot" && draft.style === "orienteering" && quests.some((w) => w.quest_type && w.quest_type !== "arrive")) problems.push("flagsOnly");
  // Memories are written after the hunt, so its capsule can only open later than the hunt ends.
  if (draft.capsule_open_at && new Date(draft.capsule_open_at).getTime() <= end) problems.push("capsuleDate");
  return problems;
}
export type QuestProblem = "name" | "place" | "answer" | "choices" | "points" | "catches" | "pool" | "landmark";
export function questProblems(w: QuestDraft): QuestProblem[] {
  const problems: QuestProblem[] = [];
  if (!w.name.trim()) problems.push("name");
  if (w.quest_type === "restore") {
    const n = w.catch_count ?? 0;
    if (!Number.isInteger(n) || n < 1 || n > LIMITS.catches) problems.push("catches");
  } else if ((w.quest_type === "question" || w.quest_type === "price") && w.pool) {
    // A pool question brings its own place.
  } else if (w.quest_type === "price") problems.push("pool");
  else if (!hasSpot(w)) problems.push("place");
  if (w.quest_type === "catch") {
    const n = w.catch_count ?? 0;
    if (!Number.isInteger(n) || n < 1 || n > ROUTE_LIMITS.catches) problems.push("catches");
  }
  if (w.quest_type === "landmark" && hasSpot(w) && !landmarkNear(w.location_lat!, w.location_lng!)) problems.push("landmark");
  if (!Number.isInteger(w.points) || w.points < 1 || w.points > LIMITS.points) problems.push("points");
  if (w.quest_type === "puzzle" || (w.quest_type === "question" && !w.pool)) {
    // The server never sends a saved answer back, so a saved puzzle left blank keeps the answer it has.
    const keeps = !!w.id && !w.answer.trim();
    if (!w.answer.trim() && !keeps) problems.push("answer");
    // A multiple-choice puzzle needs at least two options, and the answer has to be one of them.
    if (w.puzzle_kind === "choice") {
      const filled = w.choices.map((c) => c.trim()).filter(Boolean);
      if (filled.length < 2 || (!keeps && !filled.includes(w.answer.trim()))) problems.push("choices");
    }
  }
  return problems;
}
export const canPublish = (draft: HuntDraft, quests: ProblemQuest[]) => huntProblems(draft, quests).length === 0;
/** A quest with a spot on the map. */
export const hasSpot = (w: Pick<QuestDraft, "location_lat" | "location_lng">) => w.location_lat != null && w.location_lng != null;
/** What goes to the server: a catch quest drops any spot, every other kind drops the catch count. */
export function questForSave({ pool, ...w }: QuestDraft): QuestDraft & { type?: string; pool_id?: string } {
  if (w.quest_type === "restore") return { ...w, location_lat: null, location_lng: null, catch_count: w.catch_count ?? 5 };
  // The organizer's own question still saves as a puzzle, which the server keeps answering the old way.
  if (w.quest_type === "question" && !pool) return { ...w, quest_type: "puzzle", type: "puzzle", catch_count: null };
  if ((w.quest_type === "question" || w.quest_type === "price") && pool)
    return { ...w, type: w.quest_type, pool_id: pool.pool_id, location_lat: pool.location_lat, location_lng: pool.location_lng, catch_count: null };
  if (w.quest_type === "catch") return { ...w, type: "catch", catch_count: w.catch_count ?? 3 };
  if (w.quest_type === "landmark") return { ...w, type: "landmark", catch_count: null };
  return { ...w, type: w.quest_type, catch_count: null };
}
/** The edit state returns a pool question's preview beside the quest; the editor holds it as `pool`. */
type SavedQuest = QuestDraft & { pool_id?: string; type?: string; name_zh?: string; name_en?: string; question?: PoolItem["question"]; price?: PoolItem["price"] };
export function questFromSaved(q: SavedQuest): QuestDraft {
  const kind = (q.type ?? q.quest_type) as EditorQuestType;
  if (!q.pool_id || (kind !== "question" && kind !== "price")) return q.type ? { ...q, quest_type: kind } : q;
  return { ...q, quest_type: kind, pool: {
    pool_id: q.pool_id, type: kind, location_lat: q.location_lat!, location_lng: q.location_lng!,
    name_zh: q.name_zh ?? q.name, name_en: q.name_en ?? q.name, question: q.question, price: q.price,
  } };
}

/** A fresh hunt, starting on the hour and running for a week. */
export function blankDraft(): HuntDraft {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  return {
    name: "", description: "", cover: null,
    route_mode: "any", leaderboard_visible: true,
    starts_at: start.toISOString(), ends_at: new Date(start.getTime() + 7 * 86_400_000).toISOString(),
    time_limit_min: null,
    guide_mode: "near", guide_lat: null, guide_lng: null,
    pickup_radius_m: GAME_ACTION_RADIUS_M,
    play_mode: "on_foot", capsule_open_at: null, style: "challenge",
  };
}
export function blankQuest(ordinal: number, at: { lat: number; lng: number } | null): QuestDraft {
  return {
    ordinal, name: "", location_lat: at?.lat ?? null, location_lng: at?.lng ?? null,
    quest_type: "arrive", points: 10, description: "", arrive_check: "gps", image: "tpl:park",
    puzzle_kind: "choice", choices: ["", ""], answer: "",
  };
}

// ---------- live ----------
/** Development stand-in for co-admins until the D1 backend is live; kept on this device only. */
const sampleAdmins = new Map<string, CoAdmin[]>();
type RpcResult = { data: unknown; error: { message?: string; code?: string } | null };
// Call through the client (never a detached supabase.rpc, which loses its `this`).
const rpc = (fn: string, args?: Record<string, unknown>): Promise<RpcResult> =>
  (supabase as unknown as { rpc: (f: string, a?: Record<string, unknown>) => Promise<RpcResult> }).rpc(fn, args);
/** Until the Release 2 and 3 backends are live, the server never sees these choices; development keeps them here. */
type EventChoice = Pick<HuntDraft, "play_mode" | "capsule_open_at" | "style">;
const sampleChoices = new Map<string, Partial<EventChoice>>();
const forServer = (id: string | null, draft: HuntDraft): Partial<HuntDraft> => {
  const sent: Partial<HuntDraft> = { ...draft }, kept: Partial<EventChoice> = {};
  if (!GROUP_EVENT_BACKEND) { kept.play_mode = draft.play_mode; kept.capsule_open_at = draft.capsule_open_at; delete sent.play_mode; delete sent.capsule_open_at; }
  if (!ON_FOOT_HUNT_BACKEND) { kept.style = draft.style; delete sent.style; }
  if (id) sampleChoices.set(id, kept);
  return sent;
};
const fail = (e: { message?: string } | null) => {
  if (!e) return;
  throw new PrivateHuntError(errorCode(e.message ?? ""));
};
export const organizer = {
  /** Puts the quests in this order (every quest id once); the server sets ordinals 1..n in one step. */
  async reorder(id: string, order: string[]): Promise<void> {
    if (!ORGANIZER_TOOLS_BACKEND) return;
    const { error } = await rpc("private_hunt_reorder", { p_hunt: id, p_order: order });
    fail(error);
  },
  /** Clears one player's run, or everyone's when `user` is null; they stay joined. Collected stamps stay. */
  async reset(id: string, user: string | null): Promise<void> {
    if (!ORGANIZER_TOOLS_BACKEND) return;
    const { error } = await rpc("private_hunt_reset", { p_hunt: id, p_user: user });
    fail(error);
  },
  async admins(id: string): Promise<CoAdmin[]> {
    if (!ORGANIZER_TOOLS_BACKEND) return [...(sampleAdmins.get(id) ?? [])];
    const { data, error } = await rpc("private_hunt_admins", { p_hunt: id });
    fail(error); return (data as CoAdmin[] | null) ?? [];
  },
  /** Owner only; the person must be one of the owner's friends. */
  async addAdmin(id: string, friend: CoAdmin): Promise<void> {
    if (!ORGANIZER_TOOLS_BACKEND) { sampleAdmins.set(id, [...(sampleAdmins.get(id) ?? []), friend]); return; }
    const { error } = await rpc("private_hunt_admin_add", { p_hunt: id, p_user: friend.user });
    fail(error);
  },
  async removeAdmin(id: string, user: string): Promise<void> {
    if (!ORGANIZER_TOOLS_BACKEND) { sampleAdmins.set(id, (sampleAdmins.get(id) ?? []).filter((a) => a.user !== user)); return; }
    const { error } = await rpc("private_hunt_admin_remove", { p_hunt: id, p_user: user });
    fail(error);
  },
  /** Whether this account is on the server-owned organizer allow-list. */
  canCreate(profile: Record<string, unknown> | null | undefined) {
    return profile?.can_create_hunts === true;
  },
  async mine(userId: string): Promise<OwnedHunt[]> {
    const { data, error } = await rpc("private_hunt_organized");
    fail(error); return (data as OwnedHunt[] | null) ?? [];
  },
  /**
   * `locked`: someone has started (joined, with the D1 backend), so the route, times and quests can no
   * longer change (the server refuses with hunt_locked). `role`: owner or co-admin; older servers send none.
   */
  async get(userId: string, id: string): Promise<{ draft: HuntDraft; quests: QuestDraft[]; status: HuntStatus; code: string | null; locked?: boolean; role?: HuntRole }> {
    const { data, error } = await rpc("private_hunt_edit_state", { p_hunt: id });
    fail(error);
    const state = data as { draft: HuntDraft; quests: SavedQuest[]; status: HuntStatus; code: string | null; locked: boolean; role?: HuntRole };
    // Older servers keep no pickup circle: the hunt uses the normal map's.
    return { ...state, draft: { ...state.draft, pickup_radius_m: pickupRadius(state.draft),
      play_mode: state.draft.play_mode ?? "on_foot", capsule_open_at: state.draft.capsule_open_at ?? null, style: state.draft.style ?? "challenge", ...sampleChoices.get(id) }, quests: state.quests.map(questFromSaved) };
  },
  async create(userId: string, draft: HuntDraft): Promise<string> {
    const { data, error } = await rpc("private_hunt_create", { p_draft: forServer(null, draft) });
    fail(error); return (data as { id: string }).id;
  },
  async update(userId: string, id: string, draft: HuntDraft): Promise<void> {
    const { error } = await rpc("private_hunt_update", { p_hunt: id, p_draft: forServer(id, draft) });
    fail(error); return;
  },
  async saveQuest(userId: string, id: string, w: QuestDraft): Promise<void> {
    const { error } = await rpc("private_hunt_quest_save", { p_hunt: id, p_quest: questForSave(w) });
    fail(error); return;
  },
  async deleteQuest(userId: string, id: string, questId: string): Promise<void> {
    const { error } = await rpc("private_hunt_quest_delete", { p_quest: questId });
    fail(error); return;
  },
  /** Publishing mints the join code on the server. */
  async publish(userId: string, id: string): Promise<string> {
    const { data, error } = await rpc("private_hunt_publish", { p_hunt: id });
    fail(error); return (data as { join_code: string }).join_code;
  },
  async close(userId: string, id: string): Promise<void> {
    const { error } = await rpc("private_hunt_close", { p_hunt: id });
    fail(error); return;
  },
  /** How everyone is doing. The organizer sees names, points and times, never live positions. */
  async review(userId: string, hunt: OwnedHunt): Promise<Review> {
    const { data, error } = await rpc("private_hunt_review", { p_hunt: hunt.id });
    fail(error);
    const r = data as Review;
    return { ...r, members: byRank(r.members) };
  },
  /** Points on offer, for the editor's summary line. */
  totalPoints,
};

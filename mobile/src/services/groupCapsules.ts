// Group capsules (一起寫): several writers, one capsule (docs/design/group-capsules.md).
// n→1 goes to one friend; n→n (recipient null) goes to everyone who wrote.
// The contract is Codex's GC1 backend. Until it ships, development builds keep group capsules
// in a sample on this device; production hides 一起寫.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

/** Codex's GC1 backend is live. Switch on when its migration and hosted types are applied. */
export const GROUP_CAPSULES_BACKEND = false;
export const GROUP_SAMPLE = !GROUP_CAPSULES_BACKEND && typeof __DEV__ !== "undefined" && __DEV__;
/** Create offers 一起寫 wherever this is on. */
export const GROUP_CAPSULES = GROUP_CAPSULES_BACKEND || GROUP_SAMPLE;

export const GROUP_LIMITS = { name: 40, writers: 50, message: 500 } as const;
/** Writing deadlines Create offers, in days from now. */
export const DEADLINES = { d3: 3, w1: 7, w2: 14 } as const;
export type Deadline = keyof typeof DEADLINES;

export type GroupPerson = { id: string; name: string; avatar: Record<string, unknown> | null };
export type GroupWriter = GroupPerson & { wrote: boolean; opened_at: string | null };
export type GroupStatus = "writing" | "sealed" | "cancelled";
export type GroupCapsule = {
  id: string; name: string; organizer: string;
  /** One friend (n→1), or null for everyone who wrote (n→n). */
  recipient: GroupPerson | null;
  vessel: string; open_at: string; writes_until: string; status: GroupStatus; sealed_at: string | null;
  invite_code: string; writers: GroupWriter[];
  /** n→1: when the recipient opened it. n→n: when I opened it. */
  opened_at: string | null;
};
export type GroupPage = { message: string; drawing: string | null; photo: string | null; voice_path: string | null; voice_ms: number | null };
export type WrittenPage = GroupPage & { writer: string };
export type GroupPreview = { id: string; name: string; organizer: GroupPerson; recipient: GroupPerson | null; writers: number; writes_until: string; status: GroupStatus };
export type CreateGroup = {
  name: string; recipient: GroupPerson | null; vessel: string; open_at: string; writes_until: string;
  invite: GroupPerson[]; page: GroupPage | null; me: GroupPerson;
};

export type GroupErrorCode = "no_name" | "bad_deadline" | "not_friend" | "recipient" | "full" | "no_pages" | "sealed" | "not_allowed" | "not_found" | "not_owned" | "no_copies" | "unknown";
export class GroupError extends Error { constructor(public code: GroupErrorCode) { super(code); } }
const CODES: GroupErrorCode[] = ["no_name", "bad_deadline", "not_friend", "recipient", "full", "no_pages", "sealed", "not_allowed", "not_found", "not_owned", "no_copies"];
const fail = (e: unknown): never => {
  const text = `${(e as any)?.message ?? ""} ${(e as any)?.hint ?? ""}`;
  throw new GroupError(CODES.find((c) => text.includes(c)) ?? "unknown");
};

export const everyone = (g: GroupCapsule) => g.recipient === null;
export const writerOf = (g: GroupCapsule, me: string) => g.writers.find((w) => w.id === me);
export const wroteCount = (g: GroupCapsule) => g.writers.filter((w) => w.wrote).length;
/** The organizer seals n→1; anyone who joined may seal n→n. */
export const canSeal = (g: GroupCapsule, me: string) => g.status === "writing" && (g.organizer === me || (everyone(g) && !!writerOf(g, me)));
export const inInbox = (g: GroupCapsule, me: string) => g.status === "sealed" && (g.recipient?.id === me || (everyone(g) && !!writerOf(g, me)));
export const inSent = (g: GroupCapsule, me: string) => g.status !== "cancelled" && !!writerOf(g, me);
/** The same states as a 1→1 card, plus writing. */
export function groupState(g: GroupCapsule, side: "inbox" | "sent", now = Date.now()) {
  if (g.status === "writing") return "writing" as const;
  if (g.opened_at) return "opened" as const;
  if (new Date(g.open_at).getTime() > now) return "time" as const;
  return side === "inbox" ? "ready" as const : "waiting" as const;
}
const daysFrom = (n: number, from = Date.now()) => new Date(from + n * 86_400_000).toISOString();
export const deadlineDate = (d: Deadline) => daysFrom(DEADLINES[d]);

// ---------- Development sample: group capsules kept on this device ----------

const SAMPLE_PEOPLE: Record<string, GroupPerson> = Object.fromEntries(([
  ["mia", "小美", "Mia", "03"], ["jay", "阿傑", "Jay", "02"], ["leo", "Leo", "Leo", "04"], ["kiki", "佳佳", "Kiki", "05"],
  ["ben", "Ben", "Ben", "06"], ["tina", "雅婷", "Tina", "07"], ["max", "Max", "Max", "08"],
] as const).map(([k, zh, en, pic]) => [k, { id: `sample-${k}`, name: `${zh} · ${en}`, avatar: { set: "illus", id: pic } }]));
const SAMPLE_LETTERS: Record<string, string> = {
  mia: "記得那天我們在頂樓看日落嗎？十年後再一起看一次。\nRemember the sunset on the roof? Let's watch one again.",
  jay: "希望那時候的你，還是會為小事大笑。\nI hope you still laugh at small things.",
  kiki: "謝謝你一直都在。\nThank you for always being there.",
  leo: "我們做到了。\nWe made it.",
  ben: "一路順風，記得回來。\nSafe travels, and come back.",
  tina: "把這封信當成一個擁抱。\nTake this letter as a hug.",
  max: "下次見面，我請客。\nNext time, dinner is on me.",
};
type Sample = { groups: GroupCapsule[]; pages: Record<string, Record<string, GroupPage>> };
let sample: Sample | null = null, sampleUser = "";
const sampleKey = (me: string) => `tc.groupSample.${me}`;
const page = (message: string): GroupPage => ({ message, drawing: null, photo: null, voice_path: null, voice_ms: null });
const writer = (p: GroupPerson, wrote: boolean, opened_at: string | null = null): GroupWriter => ({ ...p, wrote, opened_at });
const nameOf = (zh: string, en: string) => `${zh} · ${en}`;

function seed(me: GroupPerson): Sample {
  const P = SAMPLE_PEOPLE, day = 86_400_000, now = Date.now();
  const grad: GroupCapsule = { id: "sample-grad", name: nameOf("2027 畢業班", "Class of 2027"), organizer: P.mia!.id, recipient: null, vessel: "dome",
    open_at: new Date(now - day).toISOString(), writes_until: new Date(now - 30 * day).toISOString(), status: "sealed", sealed_at: new Date(now - 365 * day).toISOString(), invite_code: "GRD7Q2",
    writers: [writer(P.mia!, true, new Date(now - day / 2).toISOString()), writer(P.jay!, true), writer(me, true), writer(P.kiki!, true, new Date(now - day / 3).toISOString()), writer(P.tina!, true)], opened_at: null };
  const leo: GroupCapsule = { id: "sample-leo", name: nameOf("Leo 30 歲生日", "Leo's 30th"), organizer: me.id, recipient: P.leo!, vessel: "lantern",
    open_at: daysFrom(100), writes_until: daysFrom(6), status: "writing", sealed_at: null, invite_code: "LEO30K",
    writers: [writer(me, false), writer(P.mia!, true), writer(P.jay!, true), writer(P.kiki!, true), writer(P.ben!, false), writer(P.tina!, false), writer(P.max!, false)], opened_at: null };
  const ben: GroupCapsule = { id: "sample-ben", name: nameOf("Ben 的送別", "Farewell, Ben"), organizer: P.kiki!.id, recipient: P.ben!, vessel: "suitcase",
    open_at: daysFrom(240), writes_until: daysFrom(5), status: "writing", sealed_at: null, invite_code: "K7Q2FD",
    writers: [writer(P.kiki!, true), writer(P.mia!, true), writer(P.jay!, false), writer(P.tina!, false)], opened_at: null };
  const bday: GroupCapsule = { id: "sample-bday", name: nameOf("你的生日", "Your birthday"), organizer: P.mia!.id, recipient: me, vessel: "musicbox",
    open_at: daysFrom(40), writes_until: new Date(now - 2 * day).toISOString(), status: "sealed", sealed_at: new Date(now - 2 * day).toISOString(), invite_code: "BDAY88",
    writers: [writer(P.mia!, true), writer(P.jay!, true), writer(P.kiki!, true), writer(P.max!, true)], opened_at: null };
  const pages: Sample["pages"] = {};
  for (const g of [grad, leo, ben, bday]) {
    pages[g.id] = {};
    for (const w of g.writers) if (w.wrote) pages[g.id]![w.id] = page(w.id === me.id ? "畢業快樂！十年後見。\nHappy graduation! See you in ten years." : SAMPLE_LETTERS[w.id.replace("sample-", "")] ?? "");
  }
  return { groups: [grad, leo, ben, bday], pages };
}
/** A join code from the Ben sample, for trying the invite screen. */
export const SAMPLE_JOIN_CODE = "BEN5ME";
const benInvite = (): GroupCapsule => ({ id: "sample-join", name: nameOf("阿傑升職", "Jay's promotion"), organizer: SAMPLE_PEOPLE.tina!.id, recipient: SAMPLE_PEOPLE.jay!, vessel: "envelope",
  open_at: daysFrom(60), writes_until: daysFrom(4), status: "writing", sealed_at: null, invite_code: SAMPLE_JOIN_CODE,
  writers: [writer(SAMPLE_PEOPLE.tina!, true), writer(SAMPLE_PEOPLE.kiki!, true), writer(SAMPLE_PEOPLE.max!, false)], opened_at: null });

async function loadSample(me: GroupPerson): Promise<Sample> {
  if (sample && sampleUser === me.id) return sample;
  sampleUser = me.id;
  try { const raw = await AsyncStorage.getItem(sampleKey(me.id)); sample = raw ? JSON.parse(raw) : seed(me); } catch { sample = seed(me); }
  return sample!;
}
const saveSample = () => { if (sample) void AsyncStorage.setItem(sampleKey(sampleUser), JSON.stringify(sample)).catch(() => {}); };
/** At the deadline it seals with the pages written, or is cancelled when nobody wrote. */
function settle(g: GroupCapsule, now = Date.now()) {
  if (g.status !== "writing" || new Date(g.writes_until).getTime() > now) return g;
  g.status = wroteCount(g) ? "sealed" : "cancelled";
  g.sealed_at = g.status === "sealed" ? g.writes_until : null;
  if (g.status === "sealed") g.writers = g.writers.filter((w) => w.wrote);
  return g;
}
const findSample = (s: Sample, id: string) => { const g = s.groups.find((x) => x.id === id); if (!g) throw new GroupError("not_found"); return settle(g); };
const code = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
// Hand screens copies, so React sees a change after the sample is edited in place.
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const gone = (g: GroupCapsule) => { if (g.status !== "writing") throw new GroupError("sealed"); };

// ---------- The API the screens use ----------

const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
  const { data, error } = await (supabase.rpc as any)(name, args);
  if (error) fail(error);
  return data as T;
};

/** `me` is the signed-in person; the sample needs their name and picture to seat them in the samples. */
export const groups = {
  async list(me: GroupPerson): Promise<GroupCapsule[]> {
    if (GROUP_CAPSULES_BACKEND) return rpc("group_capsule_list", {});
    const s = await loadSample(me);
    s.groups.forEach((g) => settle(g));
    return copy(s.groups.filter((g) => inSent(g, me.id) || inInbox(g, me.id)));
  },
  async get(id: string, me: GroupPerson): Promise<GroupCapsule> {
    if (GROUP_CAPSULES_BACKEND) return rpc("group_capsule_room", { p_id: id });
    const s = await loadSample(me), g = findSample(s, id);
    // The n→1 recipient never sees it before sealing.
    if (!writerOf(g, me.id) && !(g.status === "sealed" && g.recipient?.id === me.id)) throw new GroupError("not_allowed");
    return copy(g);
  },
  async create(args: CreateGroup): Promise<GroupCapsule> {
    if (!args.name.trim()) throw new GroupError("no_name");
    if (new Date(args.writes_until) >= new Date(args.open_at)) throw new GroupError("bad_deadline");
    if (GROUP_CAPSULES_BACKEND) return rpc("group_capsule_create", {
      p_name: args.name.trim(), p_recipient: args.recipient?.id ?? null, p_vessel: args.vessel, p_open_at: args.open_at, p_writes_until: args.writes_until,
      p_invite: args.invite.map((p) => p.id), p_message: args.page?.message ?? null, p_drawing: args.page?.drawing ?? null, p_photo: args.page?.photo ?? null,
      p_voice: args.page?.voice_path ?? null, p_voice_ms: args.page?.voice_ms ?? null,
    });
    const s = await loadSample(args.me);
    const g: GroupCapsule = { id: `group-${Date.now()}`, name: args.name.trim(), organizer: args.me.id, recipient: args.recipient, vessel: args.vessel,
      open_at: args.open_at, writes_until: args.writes_until, status: "writing", sealed_at: null, invite_code: code(),
      writers: [writer(args.me, !!args.page), ...args.invite.filter((p) => p.id !== args.recipient?.id).map((p) => writer(p, false))], opened_at: null };
    s.groups.unshift(g); s.pages[g.id] = args.page ? { [args.me.id]: args.page } : {};
    saveSample();
    return copy(g);
  },
  async myPage(id: string, me: GroupPerson): Promise<GroupPage | null> {
    if (GROUP_CAPSULES_BACKEND) return rpc("group_capsule_my_page", { p_id: id });
    const s = await loadSample(me);
    return copy(s.pages[id]?.[me.id] ?? null);
  },
  async writePage(id: string, me: GroupPerson, p: GroupPage): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("group_capsule_write", { p_id: id, p_message: p.message, p_drawing: p.drawing, p_photo: p.photo, p_voice: p.voice_path, p_voice_ms: p.voice_ms }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    const w = writerOf(g, me.id); if (!w) throw new GroupError("not_allowed");
    (s.pages[id] ??= {})[me.id] = p; w.wrote = true; saveSample();
  },
  async invite(id: string, me: GroupPerson, people: GroupPerson[]): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("group_capsule_invite", { p_id: id, p_invite: people.map((p) => p.id) }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    for (const p of people) {
      if (p.id === g.recipient?.id) throw new GroupError("recipient");
      if (!writerOf(g, p.id)) { if (g.writers.length >= GROUP_LIMITS.writers) throw new GroupError("full"); g.writers.push(writer(p, false)); }
    }
    saveSample();
  },
  async preview(inviteCode: string, me: GroupPerson): Promise<GroupPreview> {
    if (GROUP_CAPSULES_BACKEND) return rpc("group_capsule_preview", { p_code: inviteCode });
    const s = await loadSample(me);
    let g = s.groups.find((x) => x.invite_code === inviteCode.toUpperCase());
    if (!g && inviteCode.toUpperCase() === SAMPLE_JOIN_CODE) { g = benInvite(); s.groups.push(g); s.pages[g.id] = { [SAMPLE_PEOPLE.tina!.id]: page(SAMPLE_LETTERS.tina!), [SAMPLE_PEOPLE.kiki!.id]: page(SAMPLE_LETTERS.kiki!) }; saveSample(); }
    if (!g) throw new GroupError("not_found");
    settle(g);
    const organizer = g.writers.find((w) => w.id === g!.organizer) ?? me;
    return { id: g.id, name: g.name, organizer, recipient: g.recipient, writers: g.writers.length, writes_until: g.writes_until, status: g.status };
  },
  async join(inviteCode: string, me: GroupPerson): Promise<string> {
    if (GROUP_CAPSULES_BACKEND) return rpc("group_capsule_join", { p_code: inviteCode });
    const s = await loadSample(me), g = s.groups.find((x) => x.invite_code === inviteCode.toUpperCase());
    if (!g) throw new GroupError("not_found");
    settle(g); gone(g);
    if (g.recipient?.id === me.id) throw new GroupError("recipient");
    if (!writerOf(g, me.id)) { if (g.writers.length >= GROUP_LIMITS.writers) throw new GroupError("full"); g.writers.push(writer(me, false)); saveSample(); }
    return g.id;
  },
  async leave(id: string, me: GroupPerson): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("group_capsule_leave", { p_id: id }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    if (g.organizer === me.id) throw new GroupError("not_allowed");
    g.writers = g.writers.filter((w) => w.id !== me.id); delete s.pages[id]?.[me.id]; saveSample();
  },
  async remove(id: string, me: GroupPerson, writerId: string): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("group_capsule_remove", { p_id: id, p_writer: writerId }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    if (g.organizer !== me.id || writerId === me.id) throw new GroupError("not_allowed");
    g.writers = g.writers.filter((w) => w.id !== writerId); delete s.pages[id]?.[writerId]; saveSample();
  },
  async cancel(id: string, me: GroupPerson): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("group_capsule_cancel", { p_id: id }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    if (g.organizer !== me.id) throw new GroupError("not_allowed");
    g.status = "cancelled"; saveSample();
  },
  async seal(id: string, me: GroupPerson): Promise<GroupCapsule> {
    if (GROUP_CAPSULES_BACKEND) return rpc("group_capsule_seal", { p_id: id });
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    if (!canSeal(g, me.id)) throw new GroupError("not_allowed");
    if (!wroteCount(g)) throw new GroupError("no_pages");
    g.status = "sealed"; g.sealed_at = new Date().toISOString(); g.writers = g.writers.filter((w) => w.wrote); saveSample();
    return copy(g);
  },
  /** After the open time by the server clock: every written page, in the order people joined. */
  async open(id: string, me: GroupPerson): Promise<{ group: GroupCapsule; pages: WrittenPage[] }> {
    if (GROUP_CAPSULES_BACKEND) return rpc("group_capsule_open", { p_id: id });
    const s = await loadSample(me), g = findSample(s, id);
    if (!inInbox(g, me.id)) throw new GroupError("not_allowed");
    if (new Date(g.open_at).getTime() > Date.now()) throw new GroupError("not_allowed");
    const at = new Date().toISOString();
    if (!g.opened_at) g.opened_at = at;
    const w = writerOf(g, me.id); if (w && !w.opened_at) w.opened_at = at;
    saveSample();
    return copy({ group: g, pages: g.writers.filter((x) => s.pages[id]?.[x.id]).map((x) => ({ writer: x.id, ...s.pages[id]![x.id]! })) });
  },
  /** Development only: start the samples again. */
  async resetSample(me: GroupPerson) { sample = seed(me); sampleUser = me.id; saveSample(); },
};

/** The link a writer shares; it opens the invite screen. */
export const joinLink = (inviteCode: string) => `https://time-capsule-pi-two.vercel.app/together/join/${encodeURIComponent(inviteCode)}`;

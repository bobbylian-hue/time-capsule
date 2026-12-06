import { describe, expect, it, vi } from "vitest";
vi.mock("./supabase", () => ({ supabase: {} }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
import { canSeal, homeCapsules, needsMe, type GroupCapsule } from "./groupCapsules";

const w = (id: string, wrote: boolean) => ({ id, name: id, avatar: null, wrote, opened_at: null });
const cap = (writers: ReturnType<typeof w>[], extra: Partial<GroupCapsule> = {}): GroupCapsule => ({
  id: "g", name: "Trip", organizer: "kiki", recipient: null, vessel: "bottle", open_at: "2030-01-01T00:00:00Z", writes_until: "2029-01-01T00:00:00Z",
  status: "writing", sealed_at: null, invite_code: "ABC123", writers, opened_at: null, ...extra,
});

describe("group capsule rules", () => {
  it("only the organizer may seal, even for everyone", () => {
    const g = cap([w("kiki", true), w("ben", true)], { may_seal: true });
    expect(canSeal(g, "kiki")).toBe(true);
    expect(canSeal(g, "ben")).toBe(false);
    expect(canSeal({ ...g, status: "sealed" }, "kiki")).toBe(false);
  });
  it("shows a red dot until my page is written, then for the organizer once everyone has", () => {
    const g = cap([w("kiki", true), w("ben", false)]);
    expect(needsMe(g, "ben")).toBe(true);
    expect(needsMe(g, "kiki")).toBe(false);
    const all = cap([w("kiki", true), w("ben", true)]);
    expect(needsMe(all, "kiki")).toBe(true);
    expect(needsMe(all, "ben")).toBe(false);
    expect(needsMe({ ...all, status: "sealed" }, "kiki")).toBe(false);
  });
  it("interleaves sealed group and 1→1 cards in both tabs by seal time", () => {
    const rows = [
      { id: "old-letter", sealed_at: "2026-12-06T15:00:00+08:00" },
      { id: "new-letter", sealed_at: "2026-12-06T08:00:00Z" },
    ];
    const group = cap([w("ben", true)], { status: "sealed", sealed_at: "2026-12-06T07:30:00Z" });
    for (const tab of ["inbox", "sent"] as const) {
      expect(homeCapsules(rows, [group], tab, "ben").map(c => c.key)).toEqual(["new-letter", "g", "old-letter"]);
      expect(homeCapsules(rows, [group], tab, "kiki").map(c => c.key)).toEqual(["new-letter", "old-letter"]);
    }
  });
  it("ranks action-needed writing cards by deadline before other writing and sealed cards", () => {
    const groups = [
      cap([w("ben", true)], { id: "waiting", writes_until: "2026-12-06T01:00:00Z" }),
      cap([w("ben", false)], { id: "later", writes_until: "2026-12-06T03:00:00Z" }),
      cap([w("ben", false)], { id: "sooner", writes_until: "2026-12-06T02:00:00Z" }),
    ];
    const rows = [{ id: "letter", sealed_at: "2026-12-06T04:00:00Z" }];
    expect(homeCapsules(rows, groups, "sent", "ben").map(c => c.key)).toEqual(["sooner", "later", "waiting", "letter"]);
    expect(homeCapsules(rows, groups, "inbox", "ben").map(c => c.key)).toEqual(["letter"]);
  });
});

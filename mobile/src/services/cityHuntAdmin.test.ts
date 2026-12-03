import { describe, expect, it, vi } from "vitest";
vi.mock("./supabase", () => ({ supabase: {} }));
import { biggestDrop, huntProblems, newHunt } from "./cityHuntAdmin";

const lm = { id: "lm-101", lat: 25.033667, lng: 121.56481, name_zh: "台北101", name_en: "Taipei 101" };
const ready = () => ({ ...newHunt(lm, { zh: "台北", en: "Taipei" }), keeper: { lat: 25.0318, lng: 121.5648, spot_zh: "市府廣場", spot_en: "Civic Square" } });

describe("City Hunt checks", () => {
  it("a new hunt has its landmark quest and default names", () => {
    const h = ready();
    expect(h.name_en).toBe("Taipei City Hunt");
    expect(h.quests.map((q) => q.type)).toEqual(["landmark"]);
    expect(huntProblems(h)).toEqual([]);
  });
  it("refuses quests outside the area, missing bank questions and a second landmark quest", () => {
    const h = ready();
    h.quests.push({ ordinal: 2, type: "arrive", lat: 25.06, lng: 121.56481, name_zh: "遠", name_en: "Far", pool_id: null, catch_count: null });
    h.quests.push({ ordinal: 3, type: "question", lat: 25.034, lng: 121.565, name_zh: "題", name_en: "Q", pool_id: null, catch_count: null });
    h.quests.push({ ...h.quests[0], ordinal: 4 });
    expect(huntProblems(h)).toEqual(expect.arrayContaining(["outside_area", "pool", "landmark_quest"]));
  });
  it("marks the quest with the biggest drop", () => {
    expect(biggestDrop({ joined: 10, checked_in: 9, quests: [{ id: "a", done: 8 }, { id: "b", done: 3 }, { id: "c", done: 3 }], finished: 3, median_s: 100 })).toBe("b");
    expect(biggestDrop(null)).toBeNull();
  });
});

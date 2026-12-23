// A City Hunt on the admin city map (map builder R3, docs/design/map-builder.md "R3 City Hunts"). The city's other
// places stay faint; the hunt shows its area circle, its Landmark, the Keeper and numbered quest pins. Everything
// moves by dragging; the popup holds the Landmark, area and Keeper, quests and settings, with Save at its top right.
import { UNLIMITED_BALLS } from "../../services/waxBalls";
import { ON_FOOT_HUNT, STYLES } from "../../services/onFoot";
import { useOnFootText } from "../hunt/onFootStrings";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { router } from "expo-router";
import { characters, gameArt } from "../../art/manifest";
import { useLanguage } from "../../i18n";
import { keeperPortrait } from "../hunt/HuntViews";
import { QuestGlyph } from "../hunt/QuestGlyph";
import { questPinFace } from "../quests/questArt";
import { LiveMap } from "../journey/live/LiveMap";
import { mapHtml } from "../journey/live/mapHtml";
import { monumentTop, paintMonuments, placedMonument } from "../journey/live/monuments";
import { assetUri, type LiveMapHandle, type LivePin } from "../journey/live/types";
import { MAP_PMTILES_URL } from "../../services/publicCapsule";
import { QUEST_DUNGEON } from "../../services/questDungeonFlag";
import { can, statusOf, type CityMap } from "../../services/admin";
import { adminHuntLoop, allPoolPages, huntCity, type PoolEntry } from "../../services/adminHuntLoop";
import { distanceMeters } from "../../services/data";
import { insideBorder, type MapNames } from "../../services/mapBuilder";
import {
  AREA_MAX_M, AREA_MIN_M, MAX_QUESTS, OPEN_DAILY, biggestDrop, cityHuntAdmin, draftOf, huntProblems, isOpenDaily, newHunt, withStyle,
  type AdminHuntQuest, type CityHunt, type CityHuntDraft, type HuntQuestType, type HuntStatus,
} from "../../services/cityHuntAdmin";
import { C, radii, sans, serif, spacing } from "../../theme";
import { useAdmin } from "./AdminShell";
import { EditSheet, useSheetActions, type SheetActions } from "./EditSheet";
import { useCityHuntText } from "./cityHuntStrings";
import { huntTone } from "./CityHuntList";
import { useAdminText } from "./strings";
import { MapSearch } from "./MapSearch";
import { AButton, Choice, Failed, Field, Loading, Notice, Pill, Stepper, useWide } from "./ui";

type Ask = (lat: number, lng: number) => Promise<MapNames>;
type Spot = { lat: number; lng: number };
/** What the next map tap does: place an arrive or catch quest, or pick the Landmark. */
type Placing = { kind: "quest"; type: "arrive" | "catch" } | { kind: "pool"; type: "question" | "price" } | { kind: "landmark" } | null;
const ADDABLE: HuntQuestType[] = ["arrive", "question", "price", "catch"];
const dateOnly = (iso: string) => iso.slice(0, 10);
/** A point on the circle's edge, due east of its middle, where the resize handle sits. */
const edgeOf = (a: { lat: number; lng: number; radius_m: number }) => ({ lat: a.lat, lng: a.lng + a.radius_m / (111320 * Math.cos(a.lat * Math.PI / 180)) });

export function CityHuntMap({ map, huntId }: { map: CityMap; huntId: string }) {
  const isNew = huntId === "new";
  const [hunt, setHunt] = useState<CityHunt | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (isNew) return;
    let live = true;
    setError(false);
    cityHuntAdmin.get(huntId).then((h) => live && setHunt(h), () => live && setError(true));
    return () => { live = false; };
  }, [huntId, tick]);
  if (error) return <Failed onRetry={() => setTick((n) => n + 1)} />;
  if (!isNew && !hunt) return <Loading />;
  return <Editor key={hunt?.id ?? "new"} map={map} hunt={hunt} onReload={(h) => h ? setHunt(h) : setTick((n) => n + 1)} />;
}

function Editor({ map, hunt, onReload }: { map: CityMap; hunt: CityHunt | null; onReload: (h?: CityHunt) => void }) {
  const t = useCityHuntText();
  const f = useOnFootText();
  const a = useAdminText();
  const { language } = useLanguage();
  const zh = language === "zh";
  const wide = useWide();
  const { role } = useAdmin();
  const mayEdit = can(role, "edit");
  const ref = useRef<LiveMapHandle>(null);
  const landmarks = useMemo(() => map.wayposts.filter((w) => w.kind === "landmark" && statusOf(w) === "live"), [map]);
  const start = useMemo(() => hunt ? draftOf(hunt) : null, [hunt]);
  const [form, setForm] = useState<CityHuntDraft | null>(start);
  const [placing, setPlacing] = useState<Placing>(hunt ? null : { kind: "landmark" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const dirty = !!form && JSON.stringify(form) !== JSON.stringify(start);
  const set = (patch: Partial<CityHuntDraft>) => setForm((f) => f && { ...f, ...patch });
  const landmark = landmarks.find((w) => w.id === form?.landmark_id);

  // Asking the map page what the tiles call a spot, for quest names and the Keeper's meeting spot.
  const asks = useRef(new Map<number, (n: MapNames) => void>());
  const seq = useRef(0);
  const ask = useCallback<Ask>((lat, lng) => new Promise((resolve) => {
    const id = ++seq.current;
    const done = (n: MapNames) => { asks.current.delete(id); resolve(n); };
    asks.current.set(id, done);
    setTimeout(() => asks.current.get(id)?.({ names: [], area: null, habitat: null, same: [] }), 5000);
    ref.current?.command({ type: "names", seq: id, lat, lng });
  }), []);
  const nameAt = async (at: Spot) => { const n = (await ask(at.lat, at.lng)).names[0]; return n ? { zh: n.zh || n.en, en: n.en || n.zh } : null; };

  // Questions from the bank with a place: the ones inside the area show as faint pins while picking.
  const [pool, setPool] = useState<PoolEntry[]>([]);
  useEffect(() => {
    let live = true;
    allPoolPages((c) => adminHuntLoop.pool(huntCity(map.region.id), "published", c)).then((rows) => live && setPool(rows.filter((r) => r.location_lat != null && r.location_lng != null)), () => {});
    return () => { live = false; };
  }, [map.region.id]);
  const inside = (p: Spot) => !!form && distanceMeters(form.area.lat, form.area.lng, p.lat, p.lng) <= form.area.radius_m;
  const usedPool = new Set(form?.quests.map((q) => q.pool_id).filter(Boolean));
  const candidates = placing?.kind === "pool" ? pool.filter((p) => p.type === placing.type && !usedPool.has(p.id) && inside({ lat: p.location_lat!, lng: p.location_lng! })) : [];

  const html = useMemo(() => mapHtml({ pmtiles: MAP_PMTILES_URL, follow: false, center: hunt?.area ?? map.region.center, cityWave: true, builder: true }), []);
  useEffect(() => {
    const tm = setTimeout(() => {
      // Room for the popup: on the left on a computer, the lower half on a phone.
      const view = { padding: wide ? { top: 40, bottom: 40, left: 460, right: 40 } : { top: 30, bottom: 380, left: 20, right: 20 } };
      const r = form ? form.area.radius_m / 110540 : 0;
      if (form) ref.current?.fit([{ lat: form.area.lat + r, lng: form.area.lng }, { lat: form.area.lat - r, lng: form.area.lng }, edgeOf(form.area), { lat: form.area.lat, lng: 2 * form.area.lng - edgeOf(form.area).lng }], view);
      // Picking a Landmark: the whole city, so every Landmark is in view.
      else ref.current?.fit([...landmarks, ...map.wayposts.filter((w) => statusOf(w) === "live")], view);
    }, 800);
    return () => clearTimeout(tm);
  }, []);
  useEffect(() => { ref.current?.command({ type: "builder", border: map.region.border ?? null, grid: false, posts: [], dragKind: null, dragSkip: null }); }, [map]);

  const reveal = (at: Spot) => ref.current?.command(wide ? { type: "reveal", lat: at.lat, lng: at.lng, left: 432 } : { type: "reveal", lat: at.lat, lng: at.lng, bottomShare: 0.52 });
  const chooseLandmark = (id: string) => {
    const w = landmarks.find((x) => x.id === id); if (!w) return;
    setPlacing(null);
    if (!form) { setForm(newHunt(w, { zh: map.region.name_zh, en: map.region.name_en })); void nameAt({ lat: w.lat - 0.0018, lng: w.lng }).then((n) => n && setForm((f) => f && { ...f, keeper: { ...f.keeper, spot_zh: n.zh, spot_en: n.en } })); }
    else setForm({ ...form, landmark_id: w.id, quests: form.quests.map((q) => q.type === "landmark" ? { ...q, lat: w.lat, lng: w.lng, name_zh: w.name_zh, name_en: w.name_en } : q) });
    reveal(w);
  };
  const addQuest = (q: Omit<AdminHuntQuest, "ordinal">) => setForm((f) => {
    if (!f) return f;
    // New quests go before the landmark quest, which players usually finish on.
    const at = f.quests.findIndex((x) => x.type === "landmark");
    const list = [...f.quests]; list.splice(at < 0 ? list.length : at, 0, { ...q, ordinal: 0 });
    return { ...f, quests: list.map((x, i) => ({ ...x, ordinal: i + 1 })) };
  });
  const addFromPool = (p: PoolEntry) => {
    setPlacing(null);
    addQuest({ type: p.type, lat: p.location_lat!, lng: p.location_lng!, name_zh: p.place_zh, name_en: p.place_en, pool_id: p.id, catch_count: null,
      ...(p.type === "question" ? { question: { prompt_zh: p.prompt_zh, prompt_en: p.prompt_en } } : { price: { place_zh: p.place_zh, place_en: p.place_en, prompt_zh: p.prompt_zh, prompt_en: p.prompt_en } }) });
  };
  const keyOf = (q: AdminHuntQuest, i: number) => q.id ?? `new-${i}`;

  const tap = async (lat: number, lng: number) => {
    if (!mayEdit || placing?.kind !== "quest" || !form) return;
    if (!insideBorder(map.region.border, { lat, lng })) { setProblem("outside_border"); return; }
    const type = placing.type;
    setPlacing(null); setProblem(null);
    const n = await nameAt({ lat, lng });
    addQuest({ type, lat, lng, name_zh: n?.zh ?? t.type[type], name_en: n?.en ?? t.type[type], pool_id: null, catch_count: type === "catch" ? 3 : null });
  };
  const select = (id: string) => {
    const lm = id.startsWith("monument-") ? id.slice(9) : id.startsWith("lm:") ? id.slice(3) : null;
    if (lm && mayEdit && (placing?.kind === "landmark")) { chooseLandmark(lm); return; }
    if (id.startsWith("pool:")) { const p = pool.find((x) => x.id === id.slice(5)); if (p) addFromPool(p); }
  };
  const dropped = async (id: string, at: Spot) => {
    if (!form) return;
    if (id === "area:c") { set({ area: { ...form.area, lat: at.lat, lng: at.lng } }); return; }
    if (id === "area:e") { const r = Math.round(Math.min(AREA_MAX_M, Math.max(AREA_MIN_M, distanceMeters(form.area.lat, form.area.lng, at.lat, at.lng))) / 50) * 50; set({ area: { ...form.area, radius_m: r } }); return; }
    if (id === "keeper") {
      set({ keeper: { ...form.keeper, lat: at.lat, lng: at.lng } });
      const n = await nameAt(at);
      if (n) setForm((f) => f && { ...f, keeper: { ...f.keeper, spot_zh: n.zh, spot_en: n.en } });
      return;
    }
    const i = form.quests.findIndex((q, k) => `q:${keyOf(q, k)}` === id);
    if (i >= 0) setForm((f) => f && { ...f, quests: f.quests.map((q, k) => k === i ? { ...q, lat: at.lat, lng: at.lng } : q) });
  };

  const gem = assetUri(gameArt.waypostGemBlue) ?? "";
  const pins = useMemo<LivePin[]>(() => {
    const out: LivePin[] = [];
    // The rest of the city, faint and not pickable, so the hunt reads on top of it.
    for (const w of map.wayposts) if (w.kind === "common" && statusOf(w) === "live") out.push({ id: `w:${w.id}`, lat: w.lat, lng: w.lng, kind: "waypost", vessel: gem, ghost: true });
    for (const w of landmarks) {
      const mon = placedMonument({ ...w, monument: w.landmark ? w.landmark.monument : undefined });
      const mine = w.id === form?.landmark_id;
      out.push({ id: `lm:${w.id}`, lat: w.lat, lng: w.lng, kind: "landmark", vessel: assetUri(gameArt.landmarkGem) ?? "", label: zh ? w.name_zh : w.name_en,
        lift: mon ? monumentTop(mon.monument) + 4 : undefined, mon: mon ? w.id : undefined,
        ghost: !mine && placing?.kind !== "landmark", selected: mine, edit: mayEdit && placing?.kind === "landmark" });
    }
    if (form) {
      out.push({ id: "area:c", lat: form.area.lat, lng: form.area.lng, kind: "spot", vessel: "", selected: true, drag: mayEdit, edit: mayEdit });
      const e = edgeOf(form.area);
      out.push({ id: "area:e", lat: e.lat, lng: e.lng, kind: "spot", vessel: "", selected: true, tag: t.radius(form.area.radius_m), drag: mayEdit, edit: mayEdit });
      out.push({ id: "keeper", lat: form.keeper.lat, lng: form.keeper.lng, kind: "keeper", vessel: "", portrait: assetUri(keeperPortrait), figure: assetUri(characters.keeper), drag: mayEdit, edit: mayEdit });
      form.quests.forEach((q, i) => {
        if (q.type === "landmark") return; // the Landmark itself is the landmark quest
        // Question and price quests stand where their bank question is; only arrive and catch move.
        const moves = mayEdit && (q.type === "arrive" || q.type === "catch");
        out.push({ id: `q:${keyOf(q, i)}`, lat: q.lat, lng: q.lng, kind: "quest", vessel: "", quest: q.type, blue: true, ...questPinFace(q.type, "blue", false, null),
          tag: `${i + 1} · ${zh ? q.name_zh : q.name_en}`, drag: moves, edit: moves });
      });
    }
    for (const p of candidates) out.push({ id: `pool:${p.id}`, lat: p.location_lat!, lng: p.location_lng!, kind: "quest", vessel: "", quest: p.type, blue: true,
      ...questPinFace(p.type, "blue", false, null), draft: true, tag: zh ? p.place_zh : p.place_en, edit: true });
    return out;
  }, [map, landmarks, form, placing, candidates, zh, t, gem, mayEdit]);
  const monuments = useMemo(() => paintMonuments(landmarks.map((w) => placedMonument({ ...w, monument: w.landmark ? w.landmark.monument : undefined }))
    .filter((m): m is NonNullable<typeof m> => !!m).map((m) => ({ ...m, ghost: m.id !== form?.landmark_id && placing?.kind !== "landmark" }))), [landmarks, form?.landmark_id, placing]);
  const route = useMemo(() => form ? [form.keeper, ...form.quests.map((q) => ({ lat: q.lat, lng: q.lng })), form.keeper] : undefined, [form]);
  const [mark, setMark] = useState<{ lat: number; lng: number } | null>(null);
  const state = useMemo(() => ({ you: null, reach: 0, pins, monuments, route, area: form?.area ?? null, mark }), [pins, monuments, route, form?.area, mark]);

  const back = () => router.replace(`/admin/hunts?tab=city&region=${map.region.id}` as any);
  const problems = form ? huntProblems(form) : [];
  const save = async (status: HuntStatus | null) => {
    if (!form || problems.length) return false;
    setBusy(true); setProblem(null);
    try { await cityHuntAdmin.save(map.region.id, form, status); back(); return true; }
    catch (e) { setProblem((e as Error)?.message || "failed"); return false; }
    finally { setBusy(false); }
  };
  const isNew = !hunt;
  const actions: SheetActions = { dirty, canSave: !!form && !problems.length && (dirty || isNew), busy, saveLabel: isNew ? t.saveDraft : t.save, save: () => save(isNew ? "draft" : null) };
  const changeStatus = async (s: HuntStatus) => {
    if (!hunt) return;
    setBusy(true); setProblem(null);
    try { onReload(await cityHuntAdmin.setStatus(hunt.id, s)); } catch (e) { setProblem((e as Error)?.message || "failed"); } finally { setBusy(false); }
  };
  const [confirmDel, setConfirmDel] = useState(false);
  const remove = async () => {
    if (!hunt) return;
    setBusy(true);
    try { await cityHuntAdmin.remove(hunt.id); back(); } catch (e) { setProblem((e as Error)?.message || "failed"); setBusy(false); }
  };
  const resetMine = async () => {
    if (!hunt) return;
    try { await cityHuntAdmin.resetMine(hunt.id); setNotice(t.resetDone); } catch (e) { setProblem((e as Error)?.message || "failed"); }
  };
  const move = (i: number, d: -1 | 1) => setForm((f) => {
    if (!f) return f;
    const list = [...f.quests]; const [q] = list.splice(i, 1); list.splice(i + d, 0, q);
    return { ...f, quests: list.map((x, k) => ({ ...x, ordinal: k + 1 })) };
  });
  const errorText = (code: string) => t.error[code] ?? (t.problem as Record<string, string>)[code] ?? a.error[code] ?? a.error.failed;

  const ro = !mayEdit;
  const sheet = <EditSheet wide={wide} title={isNew ? t.titleNew : ro && hunt ? (zh ? hunt.name_zh : hunt.name_en) : t.titleEdit} onClose={back}>
    <SheetSave actions={actions} on={mayEdit && !!form} />
    {!form ? <Notice text={t.pickLandmark} /> : <>
      {hunt && <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        <Pill tone={huntTone(hunt.status) as any} label={t.status[hunt.status]} />
        {!ro && <Text style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{zh ? hunt.name_zh : hunt.name_en}</Text>}
      </View>}
      {hunt && <Funnel hunt={hunt} />}

      <Section title={t.landmark}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Text style={{ flex: 1, fontFamily: sans, fontSize: 15, color: C.ink }}>{landmark ? (zh ? landmark.name_zh : landmark.name_en) : "—"}</Text>
          {!ro && (placing?.kind === "landmark"
            ? <AButton small tone="ghost" title={a.ed.cancel} onPress={() => setPlacing(null)} />
            : <AButton small tone="ghost" title={t.change} onPress={() => setPlacing({ kind: "landmark" })} />)}
        </View>
        {placing?.kind === "landmark" && <Notice text={t.changing} />}
      </Section>

      <Section title={`${t.area} · ${t.keeper}`}>
        {ro ? <Text style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{t.radius(form.area.radius_m)}</Text>
          : <Stepper label={t.area} value={form.area.radius_m} min={AREA_MIN_M} max={AREA_MAX_M} step={100} format={(m) => t.radius(m)}
              onChange={(radius_m) => set({ area: { ...form.area, radius_m } })} />}
        <View style={{ flexDirection: wide ? "row" : "column", gap: spacing.sm }}>
          <Field style={{ flex: 1 }} label={`${t.keeperSpot} · 中文`} value={form.keeper.spot_zh} editable={!ro} onChangeText={(spot_zh) => set({ keeper: { ...form.keeper, spot_zh } })} />
          <Field style={{ flex: 1 }} label={`${t.keeperSpot} · English`} value={form.keeper.spot_en} editable={!ro} onChangeText={(spot_en) => set({ keeper: { ...form.keeper, spot_en } })} />
        </View>
      </Section>

      <Section title={t.questsTitle}>
        {form.quests.map((q, i) => <QuestRow key={keyOf(q, i)} q={q} n={i + 1} ro={ro} outside={!inside(q)}
          first={i === 0} last={i === form.quests.length - 1}
          onFocus={() => { ref.current?.focus(q.lat, q.lng); reveal(q); }}
          onMove={(d) => move(i, d)} onRemove={() => setForm({ ...form, quests: form.quests.filter((_, k) => k !== i).map((x, k) => ({ ...x, ordinal: k + 1 })) })}
          onCount={(catch_count) => setForm({ ...form, quests: form.quests.map((x, k) => k === i ? { ...x, catch_count } : x) })} />)}
        {!ro && form.quests.length < MAX_QUESTS && (placing?.kind === "quest" || placing?.kind === "pool"
          ? <View style={{ gap: spacing.sm }}>
              <Notice text={placing.kind === "quest" ? t.tapForQuest(t.type[placing.type]) : candidates.length ? t.pickQuestion : t.noQuestions} />
              {placing.kind === "pool" && candidates.map((p) => <AButton key={p.id} small tone="ghost" title={`${zh ? p.place_zh : p.place_en} · ${zh ? p.prompt_zh : p.prompt_en}`.slice(0, 60)} onPress={() => addFromPool(p)} />)}
              <View style={{ alignItems: "flex-start" }}><AButton small tone="ghost" title={a.ed.cancel} onPress={() => setPlacing(null)} /></View>
            </View>
          : <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" }}>
              {(ON_FOOT_HUNT && form.style === "orienteering" ? ADDABLE.filter((x) => x === "arrive") : ADDABLE).map((type) => <AButton key={type} small tone="ghost" title={`＋ ${t.type[type]}`}
                onPress={() => setPlacing(type === "arrive" || type === "catch" ? { kind: "quest", type } : { kind: "pool", type: type as "question" | "price" })} />)}
            </View>)}
      </Section>

      <Section title={t.settings}>
        <View style={{ flexDirection: wide ? "row" : "column", gap: spacing.sm }}>
          <Field style={{ flex: 1 }} label={t.nameZh} value={form.name_zh} editable={!ro} onChangeText={(name_zh) => set({ name_zh })} />
          <Field style={{ flex: 1 }} label={t.nameEn} value={form.name_en} editable={!ro} onChangeText={(name_en) => set({ name_en })} />
        </View>
        {ON_FOOT_HUNT && <>
          <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{f.style}</Text>
          <View pointerEvents={ro ? "none" : "auto"}><Choice value={form.style ?? "challenge"} onChange={(v) => setForm(withStyle(form, v, landmark))} options={STYLES.map((value) => ({ value, label: f.styles[value] }))} /></View>
          <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{f.route}</Text>
          <View pointerEvents={ro ? "none" : "auto"}><Choice value={form.route_mode ?? "ordered"} onChange={(route_mode) => set({ route_mode })} options={(["any", "ordered"] as const).map((value) => ({ value, label: f.routes[value] }))} /></View>
        </>}
        <Numbers form={form} ro={ro} onChange={set} />
        <Field label={t.openFrom} value={dateOnly(form.starts_at)} editable={!ro} placeholder="2026-12-03" inputMode="numeric"
          onChangeText={(v) => /^\d{4}-\d{2}-\d{2}$/.test(v) ? set({ starts_at: new Date(`${v}T00:00:00`).toISOString() }) : undefined} />
        <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{t.openUntil}</Text>
        {ro ? <Text style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{isOpenDaily(form.ends_at) ? t.openUntilDaily : dateOnly(form.ends_at)}</Text>
          : <Choice value={isOpenDaily(form.ends_at) ? "daily" : "date"} onChange={(v) => set({ ends_at: v === "daily" ? OPEN_DAILY : new Date(Date.now() + 30 * 86400000).toISOString() })}
              options={[{ value: "daily", label: t.openUntilDaily }, { value: "date", label: t.openUntilDate }]} />}
        {!ro && !isOpenDaily(form.ends_at) && <Field label={t.openUntilDate} value={dateOnly(form.ends_at)} placeholder="2026-12-31" inputMode="numeric"
          onChangeText={(v) => /^\d{4}-\d{2}-\d{2}$/.test(v) ? set({ ends_at: new Date(`${v}T23:59:59`).toISOString() }) : undefined} />}
      </Section>

      {!ro && problems.filter((p) => p !== "no_landmark").map((p) => <Notice key={p} tone="warn" text={t.problem[p]} />)}
      {problem && <Notice tone="stop" text={errorText(problem)} />}
      {notice && <Notice text={notice} />}

      {!ro && isNew && <View style={{ alignItems: "flex-start" }}>
        <AButton small tone="ghost" title={t.saveStaff} disabled={busy || !!problems.length} onPress={() => void save("staff")} />
      </View>}
      {!ro && hunt && !dirty && <View style={{ gap: spacing.sm, borderTopWidth: 1, borderTopColor: C.line, paddingTop: spacing.md }}>
        {confirmDel
          ? <>
              <Notice tone="stop" text={t.delAsk(zh ? hunt.name_zh : hunt.name_en)} />
              <View style={{ flexDirection: "row", gap: spacing.sm, justifyContent: "flex-end" }}>
                <AButton small tone="ghost" title={a.ed.cancel} onPress={() => setConfirmDel(false)} />
                <AButton small tone="wax" title={busy ? "…" : t.del} disabled={busy} onPress={remove} />
              </View>
            </>
          : <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {hunt.status === "draft" && <AButton small title={t.toStaff} disabled={busy} onPress={() => changeStatus("staff")} />}
              {hunt.status === "staff" && <AButton small title={t.publish} disabled={busy} onPress={() => changeStatus("live")} />}
              {hunt.status === "staff" && !hunt.was_live && <AButton small tone="ghost" title={t.toDraft} disabled={busy} onPress={() => changeStatus("draft")} />}
              {hunt.status === "live" && <AButton small tone="ghost" title={t.unpublish} disabled={busy} onPress={() => changeStatus("staff")} />}
              {hunt.status !== "draft" && <AButton small tone="ghost" title={t.resetMine} disabled={busy} onPress={resetMine} />}
              <View style={{ flex: 1 }} />
              {!hunt.was_live && <AButton small tone="ghost" title={t.del} disabled={busy} onPress={() => { setProblem(null); setConfirmDel(true); }} />}
            </View>}
      </View>}
    </>}
  </EditSheet>;

  return <View style={{ flex: 1 }}>
    <LiveMap ref={ref} html={html} state={state} onSelect={select} onTap={(lat, lng) => void tap(lat, lng)}
      onNames={(m) => asks.current.get(m.seq)?.({ names: m.names, area: m.area as MapNames["area"], habitat: (m.habitat ?? null) as MapNames["habitat"], same: m.same })}
      onBuilder={(m) => { if (m.type === "drag") void dropped(m.id, { lat: m.lat, lng: m.lng }); }} />
    <View style={{ position: "absolute", top: spacing.md, right: spacing.md, left: wide ? 432 : spacing.md, alignItems: "flex-end" }} pointerEvents="box-none">
      <MapSearch near={map.region.center} onFound={(p) => { setMark(p); ref.current?.fit([p]); }} onClear={() => setMark(null)} />
    </View>
    {sheet}
  </View>;
}

/** Hands the hunt's Save to the popup's header (the popup's context only reaches its children). */
function SheetSave({ actions, on }: { actions: SheetActions; on: boolean }) { useSheetActions(actions, on); return null; }

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={{ gap: spacing.sm, borderTopWidth: 1, borderTopColor: C.line, paddingTop: spacing.md }}>
    <Text style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{title}</Text>
    {children}
  </View>;
}

function QuestRow({ q, n, ro, outside, first, last, onFocus, onMove, onRemove, onCount }: {
  q: AdminHuntQuest; n: number; ro: boolean; outside: boolean; first: boolean; last: boolean;
  onFocus: () => void; onMove: (d: -1 | 1) => void; onRemove: () => void; onCount: (n: number) => void;
}) {
  const t = useCityHuntText();
  const { language } = useLanguage();
  const zh = language === "zh";
  const prompt = q.question ? (zh ? q.question.prompt_zh : q.question.prompt_en) : q.price ? (zh ? q.price.prompt_zh : q.price.prompt_en) : null;
  return <View style={{ gap: 6, padding: 10, borderRadius: radii.sm, borderWidth: 1, borderColor: outside ? C.wax : C.line, backgroundColor: C.white }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <Text style={{ width: 20, fontFamily: serif, fontSize: 16, color: C.blue, textAlign: "center" }}>{n}</Text>
      <QuestGlyph type={q.type} size={18} />
      <Text accessibilityRole="link" onPress={onFocus} style={{ flex: 1, fontFamily: sans, fontSize: 14, color: C.ink }} numberOfLines={1}>
        {zh ? q.name_zh : q.name_en}<Text style={{ color: C.muted }}> · {t.type[q.type]}</Text>
      </Text>
      {!ro && <>
        <Mini label={t.up} glyph="↑" disabled={first} onPress={() => onMove(-1)} />
        <Mini label={t.down} glyph="↓" disabled={last} onPress={() => onMove(1)} />
        {q.type !== "landmark" && <Mini label={t.remove} glyph="✕" onPress={onRemove} />}
      </>}
    </View>
    {!!prompt && <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted, marginLeft: 28 }} numberOfLines={2}>{prompt}</Text>}
    {q.type === "catch" && !QUEST_DUNGEON && <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginLeft: 28 }}>
      <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{t.catchCount}</Text>
      {ro ? <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{q.catch_count}</Text>
        : <Stepper label={t.catchCount} value={q.catch_count ?? 3} min={1} max={5} onChange={onCount} />}
    </View>}
  </View>;
}

function Mini({ label, glyph, disabled, onPress }: { label: string; glyph: string; disabled?: boolean; onPress: () => void }) {
  return <Text accessibilityRole="button" accessibilityLabel={label} onPress={disabled ? undefined : onPress}
    style={{ width: 26, height: 26, lineHeight: 26, textAlign: "center", borderRadius: 13, fontFamily: sans, fontSize: 13, color: disabled ? C.line : C.blue,
      ...(Platform.OS === "web" ? { cursor: disabled ? "default" : "pointer" } as object : {}) }}>{glyph}</Text>;
}

function Numbers({ form, ro, onChange }: { form: CityHuntDraft; ro: boolean; onChange: (p: Partial<CityHuntDraft>) => void }) {
  const t = useCityHuntText();
  const f = useOnFootText();
  const row = (label: string, value: number, min: number, max: number, step: number, key: "time_limit_min" | "reward_xp" | "reward_gold" | "repeat_xp" | "pickup_radius_m") =>
    <View key={key} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
      <Text style={{ fontFamily: sans, fontSize: 13, color: C.ink }}>{label}</Text>
      {ro ? <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{value}</Text>
        : <Stepper label={label} value={value} min={min} max={max} step={step} onChange={(v) => onChange({ [key]: v } as Partial<CityHuntDraft>)} />}
    </View>;
  return <View style={{ gap: spacing.sm }}>
    {ON_FOOT_HUNT && row(f.reach, form.pickup_radius_m ?? 100, 20, 100, 5, "pickup_radius_m")}
    {row(t.timeLimit, form.time_limit_min, 15, 180, 5, "time_limit_min")}
    {row(t.rewardXp, form.reward_xp, 0, 2000, 50, "reward_xp")}
    {!UNLIMITED_BALLS && row(t.rewardGold, form.reward_gold, 0, 20, 1, "reward_gold")}
    {row(t.repeatXp, form.repeat_xp, 0, 500, 10, "repeat_xp")}
  </View>;
}

/** Live players only: joined → checked in → each quest → finished, with the quest where most people stop. */
function Funnel({ hunt }: { hunt: CityHunt }) {
  const t = useCityHuntText();
  const { language } = useLanguage();
  const zh = language === "zh";
  const f = hunt.funnel;
  if (!f || !hunt.was_live) return <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{t.noFunnel}</Text>;
  const worst = biggestDrop(f);
  const top = Math.max(1, f.joined);
  const bar = (label: string, n: number, mark = false, key = label) => <View key={key} style={{ gap: 2 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
      <Text style={{ flex: 1, fontFamily: sans, fontSize: 12, color: mark ? C.wax : C.ink }} numberOfLines={1}>{label}{mark ? ` · ${t.mostStop}` : ""}</Text>
      <Text style={{ fontFamily: serif, fontSize: 13, color: C.ink }}>{n}</Text>
    </View>
    <View style={{ height: 6, borderRadius: 3, backgroundColor: "#E6EEF7" }}>
      <View style={{ width: `${Math.round(100 * n / top)}%`, height: 6, borderRadius: 3, backgroundColor: mark ? C.wax : C.blue }} />
    </View>
  </View>;
  return <View style={{ gap: 6 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
      <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{t.funnel}</Text>
      {f.median_s != null && <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{t.median(f.median_s)}</Text>}
    </View>
    {bar(t.joined, f.joined)}
    {bar(t.checkedIn, f.checked_in)}
    {f.quests.map((x, i) => { const q = hunt.quests.find((y) => y.id === x.id); return bar(`${i + 1}. ${q ? (zh ? q.name_zh : q.name_en) : "—"}`, x.done, x.id === worst, x.id); })}
    {bar(t.finished, f.finished)}
  </View>;
}

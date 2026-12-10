// The Shop's sticker side, as in the demo (docs/design/demos/stickers.html: "Shop", "Open a pack", "My stickers"):
// 貼紙包 | 我的貼紙 tabs; the city packs in a row you swipe, with odds, Buy and how to earn coins; the pack opening
// (shake, the strip tears off, three same-size boxes); My stickers per city with level up. Data from services/stickers.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { Toast } from "../../components/Toast";
import { SealLoader } from "../../components/SealLoader";
import { haptics } from "../../components/haptics";
import { useLanguage } from "../../i18n";
import { colours, COLOURS, held, StickerError, stickers, type Catalogue, type Colour, type PackResult, type StickerCity, type Wallet } from "../../services/stickers";
import { useReducedMotion } from "../../useReducedMotion";
import { C, sans, serif } from "../../theme";
import { Sticker } from "./Sticker";
import { CoinCount, CoinIcon, NewMark, PackArt, Pill, Sheet, TierTag, useStickerName } from "./StickerBits";
import { BOX, BURST, kf, PACK_KF } from "./stickerArt";
import { useStickerText } from "./strings";

export { CoinCount };
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
const cover = (c: StickerCity) => c.stickers[0].art_key;
// A sticker's best colour, and how many you hold across colours.
const best = (w: Wallet, city: string, vessel: string) => { const h = colours(w, city, vessel); return h[h.length - 1] as Colour | undefined; };
const total = (w: Wallet, city: string, vessel: string) => COLOURS.reduce((n, c) => n + held(w, city, vessel, c), 0);

/** 貼紙包 | 我的貼紙, the demo's segmented control. */
function Tabs({ tab, onTab, order }: { tab: "packs" | "mine"; onTab: (t: "packs" | "mine") => void; order: ("packs" | "mine")[] }) {
  const s = useStickerText(), { language } = useLanguage();
  return <View style={{ flexDirection: "row", backgroundColor: C.glass, borderRadius: 999, padding: 4 }}>
    {order.map((k) => <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => onTab(k)}
      style={{ flex: 1, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingVertical: 6, borderRadius: 999, backgroundColor: tab === k ? C.white : "transparent" }}>
      <Text style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{k === "packs" ? s.packs : s.mine}</Text>{k === "mine" && <NewMark label={language === "zh" ? "新" : "New"} />}
    </Pressable>)}
  </View>;
}

/** The sticker book (from the dock) puts My stickers first; `tab` picks the opening tab. */
export function StickerShop({ onCoins, book, tab: first }: { onCoins?: (n: number) => void; book?: boolean; tab?: "packs" | "mine" }) {
  const s = useStickerText();
  const { language } = useLanguage();
  const [cat, setCat] = useState<Catalogue | null>(null), [wallet, setWallet] = useState<Wallet | null>(null);
  const [tab, setTab] = useState<"packs" | "mine">(first ?? (book ? "mine" : "packs")), [city, setCity] = useState("taipei");
  const [opening, setOpening] = useState<string | null>(null), [detail, setDetail] = useState<string | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const say = (m: string) => { setNotice(m); setTimeout(() => setNotice(""), 1900); };
  const load = useCallback(async () => {
    try { const [c, w] = await Promise.all([stickers.catalogue(), stickers.wallet()]); setCat(c); setWallet(w); onCoins?.(w.gold_coins); setError(""); }
    catch { setError(s.errors.unknown); }
  }, [s]);
  useEffect(() => { void load(); }, []);
  const setW = (w: Wallet) => { setWallet(w); onCoins?.(w.gold_coins); };
  if (!cat || !wallet) return error ? <View style={{ gap: 10 }}><Toast message={error} /><Pill title={s.retry} onPress={() => void load()} /></View> : <SealLoader size={44} />;
  const series = cat.cities.find((c) => c.city_id === city) ?? cat.cities[0];
  const cname = (c: { name_zh: string; name_en: string }) => language === "zh" ? c.name_zh : c.name_en;
  return <View style={{ gap: 12 }}>
    <Tabs tab={tab} onTab={setTab} order={book ? ["mine", "packs"] : ["packs", "mine"]} />
    {tab === "packs"
      ? <Packs cat={cat} wallet={wallet} city={series.city_id} cname={cname} onCity={setCity} onBuy={() => { void haptics.tick(); setOpening(series.city_id); }} />
      : <Mine cat={cat} wallet={wallet} series={series} cname={cname} onCity={setCity} onOpen={(v) => setDetail(v)} onMissing={() => say(s.notFound)} />}
    <Toast message={notice || error} />
    {opening && <PackOpening city={cat.cities.find((c) => c.city_id === opening)!} cname={cname(cat.cities.find((c) => c.city_id === opening)!)}
      onDone={(w, next) => { setOpening(null); if (w) setW(w); if (next === "mine") setTab("mine"); }} />}
    <LevelSheet cat={cat} city={series.city_id} vessel={detail} wallet={wallet} onClose={() => setDetail(null)} onWallet={setW} onNotice={say} />
  </View>;
}

/** The city packs in a row you swipe; the middle one is full size, its neighbours smaller and faded. */
function Packs({ cat, wallet, city, cname, onCity, onBuy }: { cat: Catalogue; wallet: Wallet; city: string; cname: (c: StickerCity) => string; onCity: (c: string) => void; onBuy: () => void }) {
  const s = useStickerText();
  const [width, setWidth] = useState(0);
  const row = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const STEP = 190, PW = 330;
  const i = Math.max(0, cat.cities.findIndex((c) => c.city_id === city));
  const series = cat.cities[i];
  useEffect(() => { if (width) row.current?.scrollTo({ x: i * STEP, animated: false }); }, [width]);
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const n = Math.round(e.nativeEvent.contentOffset.x / STEP), c = cat.cities[Math.min(cat.cities.length - 1, Math.max(0, n))];
    if (c && c.city_id !== city) { void haptics.tap(); onCity(c.city_id); }
  };
  const short = cat.pack.cost - wallet.gold_coins;
  const earn: [string, number][] = [[s.earnTodaysHunt, cat.coin_rewards.todays_hunt], [s.earnLandmark, cat.coin_rewards.landmark], [s.earnCatch, cat.coin_rewards.catch], [s.earnSpin, cat.coin_rewards.spin]];
  return <View style={{ alignItems: "center", gap: 14 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
    {width > 0 && <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} snapToInterval={STEP} decelerationRate="fast" style={{ alignSelf: "stretch", overflow: "visible" }}
      onMomentumScrollEnd={settle} onScrollEndDrag={(e) => { if (!e.nativeEvent.velocity || Math.abs(e.nativeEvent.velocity.x) < .05) settle(e); }} scrollEventThrottle={16}
      contentContainerStyle={{ paddingHorizontal: (width - STEP) / 2 }}>
      {cat.cities.map((c, k) => {
        const on = k === i;
        return <Pressable key={c.city_id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={s.packTitle(cname(c))}
          onPress={() => { row.current?.scrollTo({ x: k * STEP, animated: true }); onCity(c.city_id); }}
          style={{ width: STEP, height: PW * .82, alignItems: "center" }}>
          <View style={{ position: "absolute", top: -PW * .1, opacity: on ? 1 : .55, transform: [{ scale: on ? 1 : .82 }] }}>
            <PackArt width={PW} city={cname(c)} cover={cover(c)} idle={on} />
          </View>
        </Pressable>;
      })}
    </ScrollView>}
    <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 17, color: C.ink }}>{s.packTitle(cname(series))} · {s.packSize(cat.pack.size)}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 12, rowGap: 4 }}>
      {COLOURS.map((c) => <View key={c} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><TierTag c={c} /><Text style={{ fontFamily: sans, fontSize: 12.5, color: C.ink }}>{pct(cat.pack.odds[c])}</Text></View>)}
    </View>
    <Pill title={s.buy(cat.pack.cost)} coin disabled={short > 0} onPress={onBuy} />
    {short > 0 && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{s.short(short)}</Text>}
    <View style={{ alignSelf: "stretch", backgroundColor: C.white, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, paddingVertical: 10, paddingHorizontal: 12, gap: 4 }}>
      <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 14, color: C.ink }}>{s.earn}</Text>
      {earn.map(([l, n]) => <View key={l} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontFamily: sans, fontSize: 13.5, color: C.ink }}>{l}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><CoinIcon /><Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 13.5, color: C.ink }}>{n}</Text></View>
      </View>)}
    </View>
  </View>;
}

/** My stickers: one city at a time, a numbered grid with outlines for stickers you haven't found. */
function Mine({ cat, wallet, series, cname, onCity, onOpen, onMissing }: { cat: Catalogue; wallet: Wallet; series: StickerCity; cname: (c: StickerCity) => string; onCity: (c: string) => void; onOpen: (v: string) => void; onMissing: () => void }) {
  const s = useStickerText(), name = useStickerName();
  const found = (c: StickerCity) => c.stickers.filter((x) => colours(wallet, c.city_id, x.vessel_id).length).length;
  const n = found(series), of = series.stickers.length;
  const offset = cat.cities.slice(0, cat.cities.indexOf(series)).reduce((a, c) => a + c.stickers.length, 0);
  return <View style={{ gap: 12 }}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {cat.cities.map((c) => { const on = c.city_id === series.city_id;
        return <Pressable key={c.city_id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onCity(c.city_id)}
          style={{ flexDirection: "row", alignItems: "baseline", gap: 4, borderWidth: 1.5, borderColor: on ? C.blue : C.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3, backgroundColor: C.white }}>
          <Text style={{ fontFamily: sans, fontSize: 13.5, color: on ? C.blue : C.ink }}>{cname(c)}</Text><Text style={{ fontFamily: sans, fontSize: 11, color: C.muted }}>{found(c)}/{c.stickers.length}</Text>
        </Pressable>; })}
    </ScrollView>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 13, color: C.ink }}>{s.progress(cname(series), n, of)}</Text>
      <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: C.line, overflow: "hidden" }}><View style={{ width: `${n / of * 100}%`, height: "100%", backgroundColor: C.brass }} /></View>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 14 }}>
      {series.stickers.map((x, k) => {
        const b = best(wallet, series.city_id, x.vessel_id), box = BOX[b ?? "grey"];
        const canUp = cat.level_ups.some((l) => held(wallet, series.city_id, x.vessel_id, l.from_colour) >= l.copies);
        const have = colours(wallet, series.city_id, x.vessel_id);
        return <Pressable key={x.vessel_id} accessibilityRole="button" accessibilityLabel={b ? name(x.vessel_id) : s.notFound} onPress={() => b ? onOpen(x.vessel_id) : onMissing()}
          style={{ width: "31%", flexGrow: 1, maxWidth: "32%", alignItems: "center", gap: 3, paddingTop: 10, paddingBottom: 8, paddingHorizontal: 4, borderRadius: 14, backgroundColor: b ? box.bg : C.white, borderWidth: 1.5, borderColor: b ? box.line : C.line }}>
          <Text style={{ position: "absolute", left: 8, top: 4, fontFamily: serif, fontSize: 11, color: C.muted }}>{String(offset + k + 1).padStart(2, "0")}</Text>
          {canUp && <Text style={{ position: "absolute", right: 6, top: 6, zIndex: 2, fontFamily: sans, fontWeight: "700", fontSize: 10, color: C.white, backgroundColor: C.blue, borderRadius: 999, paddingHorizontal: 6, overflow: "hidden" }}>{s.canLevel}</Text>}
          <View style={{ height: 92, justifyContent: "center" }}><Sticker art={x.art_key} colour={b ?? "grey"} size={78} ghost={!b} /></View>
          <Text numberOfLines={2} style={{ fontFamily: serif, fontWeight: "500", fontSize: 12.5, lineHeight: 16, color: C.ink, textAlign: "center" }}>{b ? name(x.vessel_id) : "？"}{b ? <Text style={{ color: C.muted, fontSize: 12 }}>{`  ×${total(wallet, series.city_id, x.vessel_id)}`}</Text> : null}</Text>
          <View style={{ flexDirection: "row", gap: 3 }}>{COLOURS.map((c) => <View key={c} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: have.includes(c) ? BOX[c].line : C.line }} />)}</View>
        </Pressable>;
      })}
    </View>
  </View>;
}

/** Tap the pack: it shakes, the strip tears off, the pack falls away and three stickers pop up in same-size boxes. */
function PackOpening({ city, cname, onDone }: { city: StickerCity; cname: string; onDone: (w: Wallet | null, next: "mine" | "shop") => void }) {
  const s = useStickerText(), name = useStickerName();
  const reduced = useReducedMotion();
  const { width: sw, height: sh } = useWindowDimensions();
  const W = Math.min(420, sw * 1.05, sh * .6);
  const shake = useRef(new Animated.Value(0)).current, strip = useRef(new Animated.Value(0)).current;
  const open = useRef(new Animated.Value(0)).current, release = useRef(new Animated.Value(0)).current, spin = useRef(new Animated.Value(0)).current;
  const pops = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const [result, setResult] = useState<PackResult | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [gone, setGone] = useState(false);
  const request = useMemo(() => stickers.newRequest(), []);
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 14000, easing: Easing.linear, useNativeDriver: true })); loop.start(); return () => loop.stop();
  }, [reduced]);
  const run = (v: Animated.Value, ms: number) => new Promise<void>((r) => { setTimeout(r, ms + 60); Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }).start(() => r()); });
  const tear = async () => {
    if (busy || result) return;
    setBusy(true); setError(""); void haptics.tick();
    const buying = stickers.buyPack(city.city_id, request);
    try {
      if (!reduced) { await Promise.all([run(shake, 450), run(strip, 450)]); await run(open, 300); }
      const res = await buying;
      void haptics.success();
      setResult(res);
      if (reduced) { setGone(true); pops.forEach((p) => p.setValue(1)); return; }
      void run(release, 1150).then(() => setGone(true));
      Animated.stagger(350, pops.map((p) => Animated.spring(p, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }))).start();
    } catch (e) {
      [shake, strip, open].forEach((v) => v.setValue(0));
      setError(s.errors[e instanceof StickerError ? e.code : "unknown"] ?? s.errors.unknown);
    } finally { setBusy(false); }
  };
  const close = (next: "mine" | "shop") => void stickers.wallet().then((w) => onDone(w, next), () => onDone(null, next));
  // The body opens (drops a little), then falls away and fades; the release rows start where the open ends.
  const drop = Animated.add(open.interpolate(kf(PACK_KF.open, 1)), release.interpolate({ ...kf(PACK_KF.release, 1), outputRange: PACK_KF.release.map((r) => r[1] - PACK_KF.release[0][1]) }));
  const bodyStyle = { opacity: release.interpolate(kf(PACK_KF.release, 2)), transform: [{ translateY: Animated.multiply(drop, W) }] };
  const stripStyle = { opacity: strip.interpolate(kf(PACK_KF.strip, 4)), transform: [
    { translateX: strip.interpolate({ ...kf(PACK_KF.strip, 1), outputRange: PACK_KF.strip.map((r) => r[1] * W) }) },
    { translateY: strip.interpolate({ ...kf(PACK_KF.strip, 2), outputRange: PACK_KF.strip.map((r) => r[2] * W) }) },
    { rotate: strip.interpolate({ ...kf(PACK_KF.strip, 3), outputRange: PACK_KF.strip.map((r) => `${r[3]}deg`) }) }] };
  return <Modal visible animationType="fade" onRequestClose={() => { if (!busy) close("shop"); }}>
    <View style={{ flex: 1, backgroundColor: C.paper, alignItems: "center", justifyContent: "center", padding: 16, overflow: "hidden" }}>
      <View pointerEvents="none" style={{ position: "absolute", width: sw * 1.6, height: sw * 1.6, borderRadius: sw, backgroundColor: C.glass, opacity: .55, top: sh * .42 - sw * .8 }} />
      <Animated.Image source={BURST} pointerEvents="none" resizeMode="contain" style={{ position: "absolute", width: 260, height: 260, top: sh * .42 - 130, opacity: .55, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }} />
      {!gone && <View style={{ position: "absolute", top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
        {!result && <Text style={{ fontFamily: sans, fontSize: 13, color: C.blue, marginBottom: 6 }}>{s.from(cname)}</Text>}
        <Animated.View style={{ transformOrigin: "50% 60%", transform: [{ rotate: shake.interpolate({ ...kf(PACK_KF.shake, 1), outputRange: PACK_KF.shake.map((r) => `${r[1]}deg`) }) }] }}>
          <Pressable accessibilityRole="button" accessibilityLabel={s.tap} disabled={busy || !!result} onPress={() => void tear()}>
            <PackArt width={W} city={cname} cover={cover(city)} idle={!busy && !result} bodyStyle={bodyStyle} stripStyle={stripStyle} />
          </Pressable>
        </Animated.View>
        {!result && <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 14, color: C.blue, opacity: busy ? 0 : 1, marginTop: -W * .06 }}>{s.tap}</Text>}
      </View>}
      {result && <View style={{ alignItems: "center", gap: 18, width: "100%" }}>
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.blue }}>{cname} · {s.packSize(result.stickers.length)}</Text>
        <View style={{ flexDirection: "row", gap: sw < 400 ? 8 : 14, justifyContent: "center" }}>
          {result.stickers.map((x, k) => <Animated.View key={k} style={{ width: sw < 400 ? 104 : 120, height: 186, justifyContent: "flex-end", alignItems: "center", gap: 6, paddingTop: 10, paddingHorizontal: 8, paddingBottom: 8,
            borderRadius: 14, backgroundColor: BOX[x.colour].bg, borderWidth: 1.5, borderColor: BOX[x.colour].line, opacity: pops[k],
            transform: [{ translateY: pops[k].interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }, { scale: pops[k].interpolate({ inputRange: [0, 1], outputRange: [.3, 1] }) }, { rotate: pops[k].interpolate({ inputRange: [0, 1], outputRange: ["-20deg", "0deg"] }) }] }}>
            <View style={{ flex: 1, justifyContent: "center" }}><Sticker art={x.art_key} colour={x.colour} size={70} /></View>
            <Text numberOfLines={2} style={{ fontFamily: serif, fontWeight: "500", fontSize: 12.5, lineHeight: 16, color: C.ink, textAlign: "center" }}>{name(x.vessel_id)}</Text>
            <View style={{ height: 18 }}>{x.is_new && <Text style={{ fontFamily: sans, fontWeight: "700", fontSize: 10, color: C.white, backgroundColor: C.wax, borderRadius: 999, paddingHorizontal: 6, overflow: "hidden" }}>{s.isNew}</Text>}</View>
          </Animated.View>)}
        </View>
        <View style={{ width: "100%", maxWidth: 300, gap: 8, marginTop: 10 }}>
          <Pill title={s.seeMine} onPress={() => close("mine")} /><Pill title={s.another} kind="ghost" onPress={() => close("shop")} />
        </View>
      </View>}
      {error !== "" && <View style={{ position: "absolute", bottom: 40, left: 16, right: 16, gap: 8, alignItems: "center" }}><Toast message={error} /><Pill title={s.close} kind="ghost" onPress={() => close("shop")} style={{ maxWidth: 300 }} /></View>}
    </View>
  </Modal>;
}

/** One sticker: its four colours, the copies of each, and level up (10 of a colour + coins → 1 of the next). */
function LevelSheet({ cat, city, vessel, wallet, onClose, onWallet, onNotice }: { cat: Catalogue; city: string; vessel: string | null; wallet: Wallet; onClose: () => void; onWallet: (w: Wallet) => void; onNotice: (m: string) => void }) {
  const s = useStickerText(), name = useStickerName();
  const [pick, setPick] = useState<Colour | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => { setPick(null); setError(""); }, [vessel]);
  const x = vessel ? cat.cities.find((c) => c.city_id === city)?.stickers.find((v) => v.vessel_id === vessel) : undefined;
  if (!vessel || !x) return <Sheet visible={false} onClose={onClose}>{null}</Sheet>;
  const have = colours(wallet, city, vessel);
  const colour: Colour = pick ?? cat.level_ups.find((l) => held(wallet, city, vessel, l.from_colour) >= l.copies)?.from_colour ?? have[have.length - 1] ?? "grey";
  const rule = cat.level_ups.find((l) => l.from_colour === colour), n = held(wallet, city, vessel, colour);
  const up = async () => {
    if (!rule) return;
    setBusy(true); setError("");
    try { const r = await stickers.levelUp(city, vessel, colour); void haptics.success(); onWallet(await stickers.wallet()); setPick(r.to_colour); onNotice(s.levelled(s.colour[r.to_colour])); }
    catch (e) { setError(s.errors[e instanceof StickerError ? e.code : "unknown"] ?? s.errors.unknown); }
    finally { setBusy(false); }
  };
  return <Sheet visible onClose={onClose}>
    <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 19, color: C.ink, textAlign: "center" }}>{name(vessel)}</Text>
    <View style={{ alignItems: "center", paddingTop: 6, paddingBottom: 2 }}><Sticker art={x.art_key} colour={colour} size={150} /></View>
    <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}><TierTag c={colour} /><Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 14, color: C.ink }}>× {n}</Text></View>
    <View style={{ flexDirection: "row", gap: 6 }}>{COLOURS.map((c) => { const got = have.includes(c);
      return <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: c === colour, disabled: !got }} onPress={() => got && setPick(c)}
        style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 8, paddingHorizontal: 2, borderRadius: 12, backgroundColor: BOX[c].bg, borderWidth: c === colour ? 2.5 : 1.5, borderColor: c === colour ? C.blue : BOX[c].line, opacity: got ? 1 : .45 }}>
        <Sticker art={x.art_key} colour={c} size={44} ghost={!got} still />
        <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 13, color: C.ink }}>{held(wallet, city, vessel, c)}</Text><TierTag c={c} />
      </Pressable>; })}</View>
    {rule ? <>
      <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 14, color: C.ink }}>{rule.copies} × {s.colour[rule.from_colour]} +</Text><CoinIcon />
        <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 14, color: C.ink }}>{rule.cost} → 1 ×</Text><TierTag c={rule.to_colour} />
      </View>
      <Pill title={s.levelUp} disabled={busy || n < rule.copies || wallet.gold_coins < rule.cost} onPress={() => void up()} />
    </> : <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 14, color: C.blue, textAlign: "center" }}>{colour === "yellow" ? s.orangeOnly : s.top}</Text>}
    <Toast message={error} />
  </Sheet>;
}


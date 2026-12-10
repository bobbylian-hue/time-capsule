// The Shop's sticker side (docs/design/demos/stickers.html, "Shop", "Open a pack", "My stickers"):
// city packs for gold coins, the pack opening, and My stickers with level up. Data from services/stickers.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Button } from "../../components/Screen";
import { Toast } from "../../components/Toast";
import { SealLoader } from "../../components/SealLoader";
import { haptics } from "../../components/haptics";
import { useLanguage } from "../../i18n";
import { colours, COLOURS, held, StickerError, stickers, type Catalogue, type Colour, type PackResult, type Wallet } from "../../services/stickers";
import { useReducedMotion } from "../../useReducedMotion";
import { C, sans, serif } from "../../theme";
import { BOX, Sticker } from "./Sticker";
import { useStickerText } from "./strings";

/** Gold coins, shown in the Shop header and anywhere coins are spent. */
export function CoinCount({ n }: { n: number | null }) {
  return <View accessibilityLabel={n === null ? undefined : useStickerText().coins(n)} style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.line, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
    <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#E6BE5A", borderWidth: 1.5, borderColor: "#B8893F" }} />
    <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{n ?? "–"}</Text>
  </View>;
}

const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
function Chip({ label, on, onPress, sub }: { label: string; on: boolean; onPress: () => void; sub?: string }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C.blue : C.line, backgroundColor: on ? C.blue : C.white }}>
    <Text style={{ fontFamily: sans, fontSize: 14, color: on ? C.white : C.ink }}>{label}{sub ? <Text style={{ fontSize: 12, color: on ? "#DCE7F3" : C.muted }}>{`  ${sub}`}</Text> : null}</Text>
  </Pressable>;
}

/** A city pack drawn in code until Codex's pack art merges: a foil card with a cover sticker and a tear strip. */
function Pack({ art, city, width, strip }: { art: string; city: string; width: number; strip?: Animated.Value }) {
  const s = useStickerText();
  return <View style={{ width, height: width * 1.36, alignItems: "center" }}>
    <Animated.View style={{ position: "absolute", top: 0, width: width * .92, height: width * .1, borderTopLeftRadius: 10, borderTopRightRadius: 10, backgroundColor: "#C9D7E8", borderBottomWidth: 1, borderStyle: "dashed", borderColor: C.blue,
      ...(strip ? { opacity: strip.interpolate({ inputRange: [0, .8, 1], outputRange: [1, .7, 0] }), transform: [{ translateX: strip.interpolate({ inputRange: [0, 1], outputRange: [0, width * .28] }) }, { translateY: strip.interpolate({ inputRange: [0, 1], outputRange: [0, -width * .35] }) }, { rotate: strip.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-64deg"] }) }] } : null) }} />
    <View style={{ position: "absolute", top: width * .1, width: width * .92, bottom: 0, borderRadius: 10, backgroundColor: "#E4EDF8", borderWidth: 2, borderColor: C.blue, alignItems: "center", justifyContent: "space-between", paddingVertical: width * .06, overflow: "hidden" }}>
      <Text style={{ fontFamily: serif, fontSize: Math.max(11, width * .07), color: C.blue }}>{s.brand}</Text>
      <View style={{ width: width * .5, height: width * .5, borderRadius: width * .25, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}><Sticker art={art} size={Math.round(width * .4)} still /></View>
      <Text style={{ fontFamily: serif, fontSize: Math.max(12, width * .09), color: C.brass }}>×3</Text>
      <View style={{ alignSelf: "stretch", backgroundColor: C.blue, paddingVertical: 4 }}><Text style={{ textAlign: "center", fontFamily: serif, fontSize: Math.max(11, width * .07), color: C.white }}>{city}</Text></View>
    </View>
  </View>;
}

export function StickerShop({ onCoins }: { onCoins?: (n: number) => void }) {
  const s = useStickerText();
  const { language } = useLanguage();
  const [cat, setCat] = useState<Catalogue | null>(null), [wallet, setWallet] = useState<Wallet | null>(null);
  const [tab, setTab] = useState<"packs" | "mine">("packs"), [city, setCity] = useState("taipei");
  const [opening, setOpening] = useState<string | null>(null), [detail, setDetail] = useState<string | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    try { const [c, w] = await Promise.all([stickers.catalogue(), stickers.wallet()]); setCat(c); setWallet(w); onCoins?.(w.gold_coins); setError(""); }
    catch { setError(s.errors.unknown); }
  }, [s]);
  useEffect(() => { void load(); }, []);
  if (!cat || !wallet) return error ? <><Toast message={error} /><Button title={s.retry} onPress={() => void load()} /></> : <SealLoader size={44} />;
  const series = cat.cities.find((c) => c.city_id === city) ?? cat.cities[0];
  const cname = (c: { name_zh: string; name_en: string }) => language === "zh" ? c.name_zh : c.name_en;
  const found = (cid: string) => cat.cities.find((c) => c.city_id === cid)!.stickers.filter((x) => colours(wallet, cid, x.vessel_id).length).length;
  const short = cat.pack.cost - wallet.gold_coins;
  return <View style={{ gap: 14 }}>
    <View style={{ flexDirection: "row", gap: 8 }}><Chip label={s.packs} on={tab === "packs"} onPress={() => setTab("packs")} /><Chip label={s.mine} on={tab === "mine"} onPress={() => setTab("mine")} /></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {cat.cities.map((c) => <Chip key={c.city_id} label={cname(c)} sub={tab === "mine" ? `${found(c.city_id)}/${c.stickers.length}` : undefined} on={c.city_id === series.city_id} onPress={() => setCity(c.city_id)} />)}
    </ScrollView>
    {tab === "packs" ? <View style={{ alignItems: "center", gap: 12 }}>
      <Pack art={series.stickers[0].art_key} city={cname(series)} width={200} />
      <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{s.packTitle(cname(series))} · {s.packSize(cat.pack.size)}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
        {COLOURS.map((c) => <View key={c} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><View style={{ backgroundColor: BOX[c].bg, borderColor: BOX[c].line, borderWidth: 1.5, borderRadius: 6, paddingHorizontal: 6 }}><Text style={{ fontFamily: sans, fontSize: 12, color: C.ink }}>{s.colour[c]}</Text></View><Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{pct(cat.pack.odds[c])}</Text></View>)}
      </View>
      <View style={{ alignSelf: "stretch" }}><Button title={s.buy(cat.pack.cost)} disabled={short > 0} onPress={() => { void haptics.tick(); setOpening(series.city_id); }} /></View>
      {short > 0 && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{s.short(short)}</Text>}
      <View style={{ alignSelf: "stretch", backgroundColor: C.white, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, padding: 14, gap: 6 }}>
        <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{s.earn}</Text>
        {([[s.earnTodaysHunt, cat.coin_rewards.todays_hunt], [s.earnLandmark, cat.coin_rewards.landmark], [s.earnCatch, cat.coin_rewards.catch], [s.earnSpin, cat.coin_rewards.spin]] as const).map(([l, n]) =>
          <View key={l} style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{l}</Text><Text style={{ fontFamily: serif, fontSize: 14, color: C.brass }}>+{n}</Text></View>)}
      </View>
    </View> : <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{s.progress(cname(series), found(series.city_id), series.stickers.length)}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {series.stickers.map((x, i) => {
          const have = colours(wallet, series.city_id, x.vessel_id), best = have[have.length - 1];
          const total = have.reduce((n, c) => n + held(wallet, series.city_id, x.vessel_id, c), 0);
          const canUp = cat.level_ups.some((l) => held(wallet, series.city_id, x.vessel_id, l.from_colour) >= l.copies);
          const box = BOX[best ?? "grey"];
          return <Pressable key={x.vessel_id} accessibilityRole="button" onPress={() => best ? setDetail(x.vessel_id) : setNotice(s.notFound)} style={{ width: "30.5%", alignItems: "center", gap: 4, paddingVertical: 10, borderRadius: 14, backgroundColor: box.bg, borderWidth: 1.5, borderColor: box.line }}>
            <Text style={{ position: "absolute", top: 4, left: 8, fontFamily: serif, fontSize: 11, color: C.muted }}>{String(i + 1).padStart(2, "0")}</Text>
            {canUp && <Text style={{ position: "absolute", top: 4, right: 6, fontFamily: sans, fontSize: 10, color: C.white, backgroundColor: C.wax, borderRadius: 8, paddingHorizontal: 5, overflow: "hidden" }}>{s.canLevel}</Text>}
            <Sticker art={x.art_key} colour={best ?? "grey"} size={72} ghost={!best} />
            <Text style={{ fontFamily: sans, fontSize: 12, color: best ? C.ink : C.muted }}>{best ? `×${total}` : "？"}</Text>
            <View style={{ flexDirection: "row", gap: 3 }}>{COLOURS.map((c) => <View key={c} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: have.includes(c) ? BOX[c].line : "#D9DEE5" }} />)}</View>
          </Pressable>;
        })}
      </View>
    </View>}
    <Toast message={notice || error} />
    {opening && <PackOpening city={opening} cat={cat} cname={cname(cat.cities.find((c) => c.city_id === opening)!)} onDone={(w, goMine) => { setOpening(null); if (w) { setWallet(w); onCoins?.(w.gold_coins); } if (goMine) setTab("mine"); }} />}
    {detail && <LevelSheet cat={cat} city={series.city_id} vessel={detail} wallet={wallet} onClose={() => setDetail(null)} onWallet={(w) => { setWallet(w); onCoins?.(w.gold_coins); }} />}
  </View>;
}

/** Tap the pack: it shakes, the strip tears off, the body drops away and three stickers pop up in rarity boxes. */
function PackOpening({ city, cat, cname, onDone }: { city: string; cat: Catalogue; cname: string; onDone: (w: Wallet | null, goMine: boolean) => void }) {
  const s = useStickerText();
  const reduced = useReducedMotion();
  const shake = useRef(new Animated.Value(0)).current, strip = useRef(new Animated.Value(0)).current, drop = useRef(new Animated.Value(0)).current;
  const pops = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const [result, setResult] = useState<PackResult | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const request = useMemo(() => stickers.newRequest(), []);
  const art = cat.cities.find((c) => c.city_id === city)!.stickers[0].art_key;
  const open = async () => {
    if (busy || result) return;
    setBusy(true); setError(""); void haptics.tick();
    const buying = stickers.buyPack(city, request);
    // Never wait on the animation alone: a paused page (background tab) must not leave the pack stuck.
    if (!reduced) await new Promise<void>((r) => { setTimeout(r, 700); Animated.parallel([
      Animated.sequence([-3, 3, -1.6, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 40, useNativeDriver: true }))),
      Animated.timing(strip, { toValue: 1, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start(() => r()); });
    try {
      const res = await buying;
      void haptics.success();
      setResult(res);
      shake.setValue(0); strip.setValue(1);
      if (reduced) { drop.setValue(1); pops.forEach((p) => p.setValue(1)); return; }
      Animated.timing(drop, { toValue: 1, duration: 700, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
      Animated.stagger(160, pops.map((p) => Animated.spring(p, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }))).start();
    } catch (e) {
      strip.setValue(0);
      setError(s.errors[e instanceof StickerError ? e.code : "unknown"] ?? s.errors.unknown);
    } finally { setBusy(false); }
  };
  const close = (goMine: boolean) => void stickers.wallet().then((w) => onDone(w, goMine), () => onDone(null, goMine));
  return <Modal transparent visible animationType="fade" onRequestClose={() => { if (!busy) close(false); }}>
    <View style={{ flex: 1, backgroundColor: "#16263FEE", alignItems: "center", justifyContent: "center", padding: 20, gap: 18 }}>
      {!result && <Text style={{ fontFamily: serif, fontSize: 15, color: "#DCE7F3" }}>{s.packTitle(cname)}</Text>}
      {(!result || !reduced) && <Animated.View pointerEvents={result ? "none" : "auto"} style={{ position: result ? "absolute" : "relative", opacity: drop.interpolate({ inputRange: [0, .55, 1], outputRange: [1, .75, 0] }),
        transform: [{ rotate: shake.interpolate({ inputRange: [-3, 3], outputRange: ["-3deg", "3deg"] }) }, { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, 180] }) }] }}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.tap} onPress={() => void open()} disabled={busy}><Pack art={art} city={cname} width={240} strip={strip} /></Pressable>
      </Animated.View>}
      {!result && <Text style={{ fontFamily: serif, fontSize: 14, color: "#9DB7D6", opacity: busy ? 0 : 1 }}>{s.tap}</Text>}
      {result && <>
        <Text style={{ fontFamily: serif, fontSize: 15, color: "#DCE7F3" }}>{cname} · {s.packSize(result.stickers.length)}</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>{result.stickers.map((x, i) => <Animated.View key={i} style={{ width: 100, alignItems: "center", gap: 4, paddingVertical: 12, borderRadius: 14, backgroundColor: BOX[x.colour].bg, borderWidth: 2, borderColor: BOX[x.colour].line,
          opacity: pops[i], transform: [{ translateY: pops[i].interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }, { scale: pops[i].interpolate({ inputRange: [0, 1], outputRange: [.3, 1] }) }] }}>
          <Sticker art={x.art_key} colour={x.colour} size={70} />
          <Text style={{ fontFamily: sans, fontSize: 12, color: C.ink }}>{s.colour[x.colour]}</Text>
          <View style={{ height: 18 }}>{x.is_new && <Text style={{ fontFamily: sans, fontSize: 11, color: C.white, backgroundColor: C.wax, borderRadius: 8, paddingHorizontal: 6, overflow: "hidden" }}>{s.isNew}</Text>}</View>
        </Animated.View>)}</View>
        <View style={{ width: "100%", maxWidth: 300, gap: 8 }}><Button title={s.seeMine} onPress={() => close(true)} /><Button title={s.close} onPress={() => close(false)} /></View>
      </>}
      <Toast message={error} />
      {error !== "" && <View style={{ width: "100%", maxWidth: 300 }}><Button title={s.close} onPress={() => close(false)} /></View>}
    </View>
  </Modal>;
}

/** One sticker: its colours, the copies of each, and the level up rule (10 of a colour + coins → 1 of the next). */
function LevelSheet({ cat, city, vessel, wallet, onClose, onWallet }: { cat: Catalogue; city: string; vessel: string; wallet: Wallet; onClose: () => void; onWallet: (w: Wallet) => void }) {
  const s = useStickerText();
  const art = cat.cities.find((c) => c.city_id === city)!.stickers.find((x) => x.vessel_id === vessel)!.art_key;
  const have = colours(wallet, city, vessel);
  const first = cat.level_ups.find((l) => held(wallet, city, vessel, l.from_colour) >= l.copies)?.from_colour ?? have[have.length - 1] ?? "grey";
  const [colour, setColour] = useState<Colour>(first), [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const rule = cat.level_ups.find((l) => l.from_colour === colour);
  const n = held(wallet, city, vessel, colour);
  const up = async () => {
    if (!rule) return;
    setBusy(true); setError("");
    try { const r = await stickers.levelUp(city, vessel, colour); void haptics.success(); onWallet(await stickers.wallet()); setColour(r.to_colour); setNotice(s.levelled(s.colour[r.to_colour])); }
    catch (e) { setError(s.errors[e instanceof StickerError ? e.code : "unknown"] ?? s.errors.unknown); }
    finally { setBusy(false); }
  };
  return <Modal transparent visible animationType="slide" onRequestClose={onClose}>
    <Pressable style={{ flex: 1, backgroundColor: "#16263FAA", justifyContent: "flex-end" }} onPress={onClose}>
      <Pressable style={{ backgroundColor: C.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, alignItems: "center", gap: 12 }} onPress={() => undefined}>
        <Sticker art={art} colour={colour} size={150} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><View style={{ backgroundColor: BOX[colour].bg, borderColor: BOX[colour].line, borderWidth: 1.5, borderRadius: 6, paddingHorizontal: 8 }}><Text style={{ fontFamily: sans, fontSize: 13, color: C.ink }}>{s.colour[colour]}</Text></View><Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>× {n}</Text></View>
        <View style={{ flexDirection: "row", gap: 8 }}>{COLOURS.map((c) => { const k = held(wallet, city, vessel, c), got = have.includes(c);
          return <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: c === colour, disabled: !got }} onPress={() => got && setColour(c)} style={{ alignItems: "center", gap: 2, padding: 6, borderRadius: 12, backgroundColor: BOX[c].bg, borderWidth: c === colour ? 2.5 : 1.5, borderColor: BOX[c].line, opacity: got ? 1 : .5 }}>
            <Sticker art={art} colour={c} size={44} ghost={!got} still /><Text style={{ fontFamily: serif, fontSize: 12, color: C.ink }}>{k}</Text></Pressable>; })}</View>
        {rule ? <>
          <Text style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{s.levelRule(rule.copies, s.colour[rule.from_colour], rule.cost, s.colour[rule.to_colour])}</Text>
          <View style={{ alignSelf: "stretch" }}><Button title={s.levelUp} disabled={busy || n < rule.copies || wallet.gold_coins < rule.cost} onPress={() => void up()} /></View>
        </> : <Text style={{ fontFamily: sans, fontSize: 14, color: C.blue }}>{colour === "yellow" ? s.orangeOnly : s.top}</Text>}
        <Toast message={notice || error} />
      </Pressable>
    </Pressable>
  </Modal>;
}

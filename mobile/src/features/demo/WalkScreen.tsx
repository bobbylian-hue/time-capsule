// Saturday's walk: the same pins as at home, now one after another along the real streets. In the demo the figure walks
// for you; on a phone your own position would do it. Each stop is punched, then asks for something learned at home.
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { gameArt } from "../../art/manifest";
import { ArtIcon } from "../../components/ArtIcon";
import { CoinIcon } from "../../components/CoinIcon";
import { haptics } from "../../components/haptics";
import type { GameState } from "../../services/game";
import { clockText } from "../../services/huntClock";
import type { QuestResult } from "../../services/quests";
import { COINS } from "../../services/waxBalls";
import { C, sans, serif, shadows, spacing } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import { DodgeFightScreen } from "../game/DodgeFightScreen";
import { DUNGEON_LIVES, dungeonStage } from "../game/dungeon";
import { SpinDisc } from "../game/SpinDisc";
import { questImageUri } from "../hunt/questImage";
import { Chip } from "../journey/JourneyControls";
import type { LiveMapHandle, LivePin } from "../journey/live/types";
import { LessonCard } from "../quests/LessonCard";
import { ArrivalStamp, ChestReward, Confetti, KeeperSay, ResultBar, type Mood } from "../quests/LessonFx";
import { questPinFace } from "../quests/questArt";
import { QuestCard, QuestScroll, questCardStyle, useQuestCardRoom } from "../quests/QuestCard";
import type { HuntMap } from "../todaysHunt/TodaysHuntScreen";
import { useTodaysHuntText } from "../todaysHunt/strings";
import { finishWalk, PACE, playedAtHome, STOPS, type WalkStop } from "./demoWeek";
import { useDemoText } from "./demoStrings";

const TYPE = { question: "question", lesson: "question", spin: "arrive", game: "catch" } as const;
/** A real metre takes this long on screen, so a 500 m leg is about 5 seconds. */
const MS_PER_M = 10;
const WHEEL = gameArt.wheel as Record<string, typeof gameArt.wheel.park>;
const STATE: GameState = { xp: 0, level: 1, xp_to_next: 0, wax_balls: 99, gold_balls: 0 };

export const stopPins = (stops: WalkStop[], done: number, zh: boolean): LivePin[] => stops.map((s, i) => ({
  id: s.id, lat: s.at.lat, lng: s.at.lng, kind: "quest", vessel: "", blue: true, done: i < done, tag: i < done ? undefined : String(s.n), label: zh ? s.name_zh : s.name_en,
  ...questPinFace(TYPE[s.ask], "blue", i < done, questImageUri(s.image)),
}));

type Step = "walking" | "here" | "ask" | "fight" | "right" | "over";

export function WalkScreen({ zh, map, onMap, onDone, onClose }: {
  zh: boolean; map: React.RefObject<LiveMapHandle | null>; onMap: (m: HuntMap | null) => void;
  /** The chest is open and the walk is saved. */ onDone: () => void; onClose: () => void;
}) {
  const t = useDemoText(), hunt = useTodaysHuntText();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions(), room = useQuestCardRoom();
  const [at, setAt] = useState(0);
  const [step, setStep] = useState<Step>("walking");
  const [left, setLeft] = useState(0);
  const [clock, setClock] = useState(0);
  const [fast, setFast] = useState(false);
  const [stamp, setStamp] = useState(false);
  const [shot, setShot] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [result, setResult] = useState<QuestResult | null>(null);
  const [mood, setMood] = useState<Mood>("idle");
  const [tries, setTries] = useState(0);
  const [time, setTime] = useState(0);
  const speed = useRef(1), alive = useRef(true);
  const walked = useRef(0), rest = useRef<number[]>([]), since = useRef(0);
  const up = useRef(new Animated.Value(0)).current, shake = useRef(new Animated.Value(0)).current;
  const stop = STOPS[at]!, name = zh ? stop.name_zh : stop.name_en;
  const enemies = useRef(dungeonStage(1, ["bamboo-tower"], Math.random));

  // The button and the card come up once they are on screen (a value nobody shows stops moving).
  const showing = step === "here" ? "here" : step === "ask" || step === "right" ? "ask" : "";
  useEffect(() => {
    if (!showing) return;
    up.setValue(reduced ? 1 : 0);
    if (!reduced) Animated.timing(up, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [showing, at, reduced]);
  const total = () => walked.current + rest.current.reduce((a, b) => a + b, 0);

  const arrive = (i: number) => {
    since.current = Date.now();
    // Down to the street at the start; after that the camera already walks along.
    if (!i) { const { lat, lng } = STOPS[0]!.at; map.current?.fit([{ lat: lat - .0009, lng: lng - .0009 }, { lat: lat + .0009, lng: lng + .0009 }], { padding: { top: 150, bottom: 260, left: 30, right: 30 }, pitch: 52, bearing: -12, ms: 1300 }); }
    onMap({ pins: stopPins(STOPS, i, zh), you: STOPS[i]!.at });
    map.current?.motion({ type: "ping", id: STOPS[i]!.id, kind: "arrive" });
    void haptics.success();
    setLeft(0); setStep("here");
  };
  /** Walks one leg, counting the metres down and the clock on. */
  const walkTo = (i: number) => {
    const s = STOPS[i]!;
    setAt(i); setStep("walking"); setWrong([]); setResult(null); setMood("idle"); setLeft(s.metres);
    if (!s.metres) { setTimeout(() => { if (alive.current) arrive(i); }, reduced ? 0 : 2200); return; }
    const before = walked.current;
    map.current?.motion({ type: "hop", ...s.at, ms: s.metres * MS_PER_M, path: s.path.slice(1, -1) });
    let gone = reduced ? s.metres : 0, last = Date.now();
    const id = setInterval(() => {
      if (!alive.current) { clearInterval(id); return; }
      const now = Date.now();
      gone = Math.min(s.metres, gone + (now - last) * speed.current / MS_PER_M); last = now;
      walked.current = before + gone / PACE;
      setLeft(Math.round(s.metres - gone)); setClock(total());
      if (gone >= s.metres) { clearInterval(id); setTimeout(() => { if (alive.current) arrive(i); }, 150); }
    }, 100);
  };
  useEffect(() => {
    alive.current = true;
    map.current?.motion({ type: "hopReset" });
    map.current?.motion({ type: "speed", k: 1 });
    onMap({ pins: stopPins(STOPS, 0, zh), you: STOPS[0]!.at });
    map.current?.fit(STOPS.map((s) => s.at), { padding: { top: 150, bottom: 160, left: 50, right: 50 }, pitch: 45, ms: 1200 });
    walkTo(0);
    return () => { alive.current = false; map.current?.motion({ type: "hopReset" }); map.current?.motion({ type: "speed", k: 1 }); };
  }, []);
  // The clock keeps going while you are at a stop.
  useEffect(() => {
    if (step === "walking" || step === "over" || step === "right") return;
    const id = setInterval(() => setClock(total() + (Date.now() - since.current) / 1000), 500);
    return () => clearInterval(id);
  }, [step]);

  const punch = () => { void haptics.thump(); setStamp(true); setStep("ask"); };
  const solved = () => {
    rest.current[at] = (Date.now() - since.current) / 1000;
    setClock(total()); setStep("right"); setShot((n) => n + 1); setMood("yay");
    map.current?.motion({ type: "ping", id: stop.id, kind: "burst" });
    onMap({ pins: stopPins(STOPS, at + 1, zh), you: stop.at });
  };
  const missed = () => { void haptics.warn(); setMood("sad"); if (!reduced) Animated.sequence([-1, 1, -.6, .6, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 70, useNativeDriver: true }))).start(); };
  const choose = (i: number) => {
    if (i !== stop.answer) { setWrong((w) => [...w, i]); missed(); return; }
    void haptics.success();
    setResult({ ok: true, done: true, points: 10, correct_answer: { choice: i } });
    solved();
  };
  const next = () => {
    void haptics.tap();
    if (at + 1 < STOPS.length) { walkTo(at + 1); return; }
    setTime(finishWalk(rest.current).duration_s);
    setStep("over");
  };
  /** Out of the fight without a win: try again, or finish the walk without it. */
  const leave = () => { setTries((n) => n + 1); setStep("ask"); };
  const toggle = () => { const k = fast ? 1 : 4; speed.current = k; setFast(!fast); map.current?.motion({ type: "speed", k }); void haptics.tick(); };

  if (step === "fight") return <DodgeFightScreen key={tries} state={STATE} onState={() => {}} avatar={{ set: "illus", id: "01" }}
    capsule={{ id: `walk-${tries}`, vessel: "bamboo-tower", rarity: "common", ...stop.at, expires_at: new Date(Date.now() + 3_600_000).toISOString(), attempts_left: 3 }}
    onClose={(won?: boolean) => { if (won) solved(); else leave(); }}
    home={{ onQuit: leave, onBack: leave, index: 0, total: 1, results: [], stage: { enemies: enemies.current, lives: DUNGEON_LIVES, maxLives: DUNGEON_LIVES, cards: {}, gates: true } }} />;

  const head = `${stop.n} · ${name}`, asking = step === "ask" || step === "right";
  return <View pointerEvents="box-none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 34 }}>
    <SafeAreaView edges={["top", "left", "right"]} pointerEvents="box-none">
      <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Chip onPress={onClose} label={t.close}><ArtIcon name="close" size={20} /></Chip>
        <View style={{ flex: 1, minHeight: 52, paddingHorizontal: 16, paddingVertical: 7, borderRadius: 22, backgroundColor: "rgba(246,248,251,.96)", gap: 6, ...shadows.card }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontFamily: serif, fontSize: 16, color: C.ink }}>{head}</Text>
            {step === "walking" && left > 0 && <Text style={{ fontFamily: serif, fontSize: 16, color: C.blue, fontVariant: ["tabular-nums"] }}>{t.away(left)}</Text>}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View accessible accessibilityLabel={`${at} / ${STOPS.length}`} style={{ flex: 1, flexDirection: "row", gap: 5 }}>
            {STOPS.map((s, i) => { const done = i < at || (i === at && (step === "right" || step === "over")); return <View key={s.id} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: done ? C.plum : C.line, overflow: "hidden" }}>
              {i === at && !done && <View style={{ width: `${s.metres ? 100 * (1 - left / s.metres) : 100}%`, height: 5, borderRadius: 3, backgroundColor: C.blue }} />}
            </View>; })}
          </View>
          <Text style={{ minWidth: 42, textAlign: "right", fontFamily: serif, fontSize: 15, color: C.ink, fontVariant: ["tabular-nums"] }}>{clockText(clock)}</Text>
          </View>
        </View>
      </View>
      {step === "walking" && !reduced && <View pointerEvents="box-none" style={{ alignItems: "flex-end", paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Chip onPress={toggle} label={t.speed} active={fast}><Text style={{ fontFamily: sans, fontSize: 13, fontWeight: "600", color: fast ? C.white : C.blue, paddingHorizontal: 6 }}>{fast ? "×4" : t.speed}</Text></Chip>
      </View>}
    </SafeAreaView>
    <View style={{ flex: 1 }} pointerEvents="none" />
    <SafeAreaView edges={["bottom"]} pointerEvents="box-none" style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
      {step === "here" && <Animated.View style={{ alignItems: "center", opacity: up, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
        <Pressable accessibilityRole="button" onPress={punch} style={({ pressed }) => ({ width: 128, height: 128, borderRadius: 64, alignItems: "center", justifyContent: "center", backgroundColor: C.blue, borderWidth: 5, borderColor: C.white, transform: [{ scale: pressed ? .94 : 1 }], ...shadows.card })}>
          <Text style={{ fontFamily: serif, fontSize: 26, color: C.white }}>{t.punch}</Text>
        </Pressable>
      </Animated.View>}
      {asking && <Animated.View style={[questCardStyle, { maxHeight: room, opacity: up, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }, { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12] }) }] }]}>
        {stop.ask === "question" && stop.quest && <QuestScroll answered={!!result}><QuestCard quest={stop.quest} zh={zh} result={result} picked={result ? stop.answer! : null} wrong={wrong} marks={[]} text="" busy={false} catchCount={0} caught={0} mood={mood}
          onText={() => {}} onChoose={choose} onGuess={() => {}} onCatch={() => {}} /></QuestScroll>}
        {stop.ask === "lesson" && stop.lesson && step === "ask" && <LessonCard lesson={stop.lesson} tag={`${stop.n} · ${hunt.mandarin} · ${name}`} zh={zh} still={reduced} busy={false} onRight={() => { solved(); next(); }} onMiss={missed} />}
        {stop.ask === "spin" && <View style={{ alignItems: "center", gap: 14, paddingVertical: 6 }}>
          <Text style={{ fontFamily: serif, fontSize: 18, color: C.ink }}>{name}</Text>
          <SpinDisc source={WHEEL[stop.scene ?? "park"] ?? gameArt.wheel.park} size={190} spinnable={step === "ask"} label={t.spin} onSpin={() => { setTimeout(() => { if (alive.current) { void haptics.success(); solved(); } }, reduced ? 0 : 1300); }} />
        </View>}
        {stop.ask === "game" && step === "ask" && <>
          <KeeperSay mood={mood}><Text style={{ fontFamily: serif, fontSize: 18, lineHeight: 26, fontWeight: "700", color: C.ink }}>{t.fight}</Text></KeeperSay>
          <Pressable accessibilityRole="button" onPress={() => { void haptics.tap(); setStep("fight"); }} style={({ pressed }) => ({ alignItems: "center", backgroundColor: C.wax, borderRadius: 999, paddingVertical: 13, opacity: pressed ? .88 : 1 })}>
            <Text style={{ fontFamily: serif, fontSize: 16, color: C.white }}>{t.start}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => { solved(); next(); }} hitSlop={6} style={{ alignItems: "center", paddingVertical: 4 }}>
            <Text style={{ fontFamily: sans, fontSize: 15, fontWeight: "600", color: C.blue }}>{t.skip}</Text>
          </Pressable>
        </>}
        {step === "right" && !stop.lesson && <ResultBar key={stop.id} ok title={t.right} sub={playedAtHome(stop.quest?.quest_id) ? t.home : undefined} action={at + 1 < STOPS.length ? t.go : t.finish} still={reduced} onPress={next} />}
      </Animated.View>}
    </SafeAreaView>
    {stamp && <ArrivalStamp title={hunt.arrived} place={name} still={reduced} onDone={() => setStamp(false)} />}
    <Confetti shot={shot} width={width} still={reduced} />
    {step === "over" && <ChestReward chest still={reduced} small={t.chestSmall} title={t.chestTitle} tapLabel={t.tap} items={[
      { key: "time", icon: <Text style={{ fontFamily: serif, fontSize: 22, color: C.blue }}>{clockText(time)}</Text>, name: t.time, sub: t.km(STOPS.reduce((a, s) => a + s.metres, 0)) },
      { key: "stops", icon: <Text style={{ fontFamily: serif, fontSize: 26, color: C.plum }}>{STOPS.length}</Text>, name: t.stops, sub: `${STOPS.length} / ${STOPS.length}` },
      { key: "coins", icon: <CoinIcon size={46} />, name: t.coins, sub: `×${COINS.todaysHunt}` },
    ]} actions={[{ label: t.finish, onPress: () => { void haptics.tap(); onDone(); } }]} />}
  </View>;
}

// A clickable week of the city game (docs/design/weekly-walk.md): play Taipei from home for five days, then walk it on
// Saturday and race the others in the replay. It reuses the app's own screens and plays on sample data (demoWeek.ts).
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { figureFor, walkFor } from "../../components/Figure";
import { haptics } from "../../components/haptics";
import { Rise } from "../../components/motion";
import { shareText } from "../../components/shareText";
import { useLanguage } from "../../i18n";
import { goBack } from "../../navigation";
import { cityLevel } from "../../services/cityLevels";
import { clockText } from "../../services/huntClock";
import { MAP_PMTILES_URL } from "../../services/publicCapsule";
import { canSpeak, say } from "../../services/speech";
import { C, sans, serif, shadows, spacing } from "../../theme";
import { CapsuleRow } from "../city/Capsules";
import { CoinChip, LevelBadge, useCityGame } from "../city/useCityGame";
import { ReplayScreen } from "../hunt/ReplayScreen";
import { Chip } from "../journey/JourneyControls";
import { LiveMap } from "../journey/live/LiveMap";
import { mapHtml } from "../journey/live/mapHtml";
import { monumentsFor, paintMonuments } from "../journey/live/monuments";
import { assetUri, type LiveMapHandle } from "../journey/live/types";
import { Pill, Sheet } from "../stickers/StickerBits";
import { TodaysHuntScreen, type HuntMap } from "../todaysHunt/TodaysHuntScreen";
import { DAYS, daySource, demoCity, isDone, ME, metStops, myWalk, race, resetWeek, SATURDAY, skipTo, STOPS, TAIPEI, today, WALK, WALK_MINUTES, words } from "./demoWeek";
import { useDemoText } from "./demoStrings";
import { stopPins, WalkScreen } from "./WalkScreen";

type View_ = "home" | "hunt" | "walk" | "race";

export default function DemoScreen() {
  const { language, setLanguage } = useLanguage();
  const zh = language === "zh";
  const t = useDemoText();
  const map = useRef<LiveMapHandle>(null);
  const [view, setView] = useState<View_>("home");
  const [huntMap, setHuntMap] = useState<HuntMap | null>(null);
  const [round, setRound] = useState(0);
  const [board, setBoard] = useState(false);
  const [list, setList] = useState(false);
  const [voice, setVoice] = useState(false);
  const [note, setNote] = useState("");
  const play = useCityGame(map, `demo-${round}`, TAIPEI.id, demoCity);
  const game = play.gameOf(TAIPEI.id);
  const now = today(), known = words(), met = metStops(), mine = myWalk(), over = now > SATURDAY || (board && !!mine);
  const source = useMemo(() => daySource(Math.min(now, SATURDAY - 1), t.keeper), [view === "hunt", round]);
  const replay = useMemo(() => view === "race" || over ? race(t.keeper) : null, [view, over, zh]);

  useEffect(() => { void canSpeak().then(setVoice); }, []);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(""), 2400); return () => clearTimeout(id); }, [note]);

  const html = useMemo(() => mapHtml({ pmtiles: MAP_PMTILES_URL, center: TAIPEI, follow: false, city: true }), []);
  const monuments = useMemo(() => paintMonuments(monumentsFor([])), []);
  const home = view === "home";
  const state = useMemo(() => {
    // At home the city stands on its own; your figure joins it when you play.
    const shown = home ? { you: null, pins: stopPins(met, mine ? met.length : 0, zh), city: true } : huntMap ?? { you: TAIPEI, pins: [], city: false };
    return { you: shown.you && { lat: shown.you.lat, lng: shown.you.lng }, heading: null, reach: 0, portrait: null, figure: assetUri(figureFor(ME)), walk: assetUri(walkFor(ME)), youLabel: null, pins: shown.pins, monuments,
      route: home && met.length > 1 ? met.flatMap((s) => s.path) : undefined, city: play.paint && { ...play.paint, show: !!shown.city } };
  }, [home, huntMap, met.length, !!mine, zh, play.paint, monuments]);
  useEffect(() => { if (home && play.paint) map.current?.motion({ type: "cityView" }); }, [home, !!play.paint]);

  const back = () => { setHuntMap(null); setView("home"); setRound((n) => n + 1); };
  const open = (v: View_) => { void haptics.tap(); setBoard(false); setView(v); };
  const jump = (d: number) => { if (d <= now) return; void haptics.page(); skipTo(d); setRound((n) => n + 1); };
  const share = async () => { if (await shareText(t.shareText(clockText(replay?.list.find((r) => r.you)?.duration_s ?? 0)), "https://time-capsule-pi-two.vercel.app")) setNote(t.copied); };
  const title = over ? t.walk : now === SATURDAY ? `${t.walk} · ${t.km(WALK.metres)}` : t.day(now + 1, zh ? DAYS[now]!.title_zh : DAYS[now]!.title_en);

  return <View style={{ flex: 1, backgroundColor: C.paper }}>
    <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}><LiveMap ref={map} html={html} state={state} onSelect={() => {}} /></View>
    {home && <SafeAreaView edges={["top", "bottom"]} pointerEvents="box-none" style={{ flex: 1, justifyContent: "space-between" }}>
      <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Chip onPress={goBack} label={t.close}><ArtIcon name="back" size={20} /></Chip>
        {!!game && <View style={{ flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingLeft: 7, paddingRight: 16, borderRadius: 24, backgroundColor: "rgba(246,248,251,.94)", ...shadows.card }}>
          <LevelBadge level={cityLevel(game.city)} />
          <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{zh ? TAIPEI.name_zh : TAIPEI.name_en}</Text>
        </View>}
        <View style={{ flex: 1 }} pointerEvents="none" />
        <Chip onPress={() => setLanguage(zh ? "en" : "zh")} label={t.switchTo}><Text style={{ fontFamily: sans, fontSize: 14, fontWeight: "600", color: C.blue }}>{t.switchTo}</Text></Chip>
        <CoinChip coins={play.coins ?? 0} />
      </View>
      <View pointerEvents="box-none" style={{ width: "100%", maxWidth: 560, alignSelf: "center", padding: spacing.md, gap: spacing.md }}>
        {!!game && <CapsuleRow city={game.city} game={game} />}
        <View style={{ gap: 14, padding: spacing.md, borderRadius: 22, backgroundColor: "rgba(255,255,255,.97)", borderWidth: 1, borderColor: C.line, ...shadows.card }}>
          <WeekStrip now={now} onJump={jump} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontFamily: serif, fontSize: 20, color: C.ink }}>{title}</Text>
            {!!known.length && <Pressable accessibilityRole="button" onPress={() => { void haptics.tap(); setList(true); }} hitSlop={8} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: "#E8F0F8" }}>
              <Text style={{ fontFamily: sans, fontSize: 13, fontWeight: "600", color: C.blue }}>{t.words(known.length)}</Text>
            </Pressable>}
          </View>
          {over && !!replay && <View style={{ marginHorizontal: -6 }}>{[...replay.list].sort((a, b) => a.duration_s - b.duration_s).map((r, i) => <Rise key={r.id} turn={i}><View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, paddingHorizontal: 8, borderRadius: 14, backgroundColor: r.you ? "#E8F0F8" : undefined }}>
            <Text style={{ minWidth: 20, fontFamily: serif, fontSize: 17, color: i ? C.muted : C.brassInk, textAlign: "center" }}>{i + 1}</Text>
            <Avatar avatar={r.avatar} size={32} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 15, color: C.ink, fontWeight: r.you ? "600" : "400" }}>{r.you ? t.you : r.name}</Text>
            <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink, fontVariant: ["tabular-nums"] }}>{clockText(r.duration_s)}</Text>
          </View></Rise>)}</View>}
          {over ? <View style={{ gap: 8 }}>
            <Pill title={t.race} onPress={() => { open("race"); setBoard(true); }} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}><Pill kind="ghost" title={t.share} onPress={() => void share()} /></View>
              <View style={{ flex: 1.6 }}><Pill kind="ghost" title={now > SATURDAY ? t.again : t.keep} onPress={() => { void haptics.tap(); setBoard(false); if (now > SATURDAY) resetWeek(); setRound((n) => n + 1); }} /></View>
            </View>
          </View> : <>
            <Pill title={now === SATURDAY ? t.goWalk : t.play} onPress={() => open(now === SATURDAY ? "walk" : "hunt")} />
            {/* The walk is open on any day: where it starts, how far and how long. Once walked, it leads to your result. */}
            {now < SATURDAY && <Pressable accessibilityRole="button" onPress={() => { if (mine) { void haptics.tap(); setBoard(true); } else open("walk"); }}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, paddingHorizontal: 16, borderRadius: 18, borderWidth: 1.5, borderColor: C.brass, opacity: pressed ? .7 : 1 })}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{mine ? t.walk : t.jump}</Text>
                <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{mine ? clockText(mine.duration_s) : `${t.km(WALK.metres)} · ${t.minutes(WALK_MINUTES)} · ${zh ? STOPS[0]!.name_zh : STOPS[0]!.name_en}`}</Text>
              </View>
              <Text style={{ fontFamily: serif, fontSize: 22, color: C.brassInk }}>›</Text>
            </Pressable>}
          </>}
          {!!note && <Text accessibilityRole="alert" style={{ alignSelf: "center", fontFamily: sans, fontSize: 13, color: C.ink }}>{note}</Text>}
        </View>
      </View>
    </SafeAreaView>}
    {view === "hunt" && <TodaysHuntScreen city={TAIPEI} language={language} map={map} gameState={null} cityGame={game} source={source} onState={() => {}} onMap={setHuntMap} onFinish={() => {}} onClose={back} />}
    {view === "walk" && <WalkScreen zh={zh} map={map} onMap={setHuntMap} onDone={() => { setBoard(true); back(); }} onClose={back} />}
    {view === "race" && !!replay && <ReplayScreen run={replay.run} list={replay.list} zh={zh} avatar={ME} map={map} onMap={setHuntMap} onClose={back} />}
    {play.overlay}
    <Sheet visible={list} onClose={() => setList(false)}>
      <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 20, color: C.ink }}>{t.wordsTitle}</Text>
      <ScrollView style={{ maxHeight: 420 }}>{known.map((w) => <Pressable key={w.id} accessibilityRole="button" onPress={() => { if (voice) say(w.zh); }} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, borderBottomWidth: 1, borderBottomColor: C.line, opacity: pressed ? .6 : 1 })}>
        <View style={{ flex: 1 }}><Text style={{ fontFamily: serif, fontSize: 20, color: C.ink }}>{w.zh}</Text><Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{w.pinyin}</Text></View>
        {!zh && <Text style={{ fontFamily: sans, fontSize: 15, color: C.ink }}>{w.en}</Text>}
        {voice && <ArtIcon name="speaker" size={20} color={C.blue} />}
      </Pressable>)}</ScrollView>
    </Sheet>
  </View>;
}

/** Monday to Saturday. Tapping a later day plays the ones before it for you (demo only). */
function WeekStrip({ now, onJump }: { now: number; onJump: (d: number) => void }) {
  const t = useDemoText();
  return <View style={{ flexDirection: "row", alignItems: "center" }}>{t.days.map((d, i) => {
    const done = isDone(i), on = i === now, sat = i === SATURDAY, size = sat ? 44 : 36;
    return <React.Fragment key={i}>
      {i > 0 && <View style={{ flex: 1, height: 3, backgroundColor: isDone(i - 1) ? C.plum : C.line }} />}
      <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={done ? t.done(i + 1) : sat ? t.walk : t.day(i + 1, "")} hitSlop={4} onPress={() => onJump(i)}
        style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: done ? C.plum : on ? C.blue : C.white, borderWidth: 2, borderColor: done ? C.plum : on ? C.blue : sat ? C.brass : C.line }}>
        <Text style={{ fontFamily: serif, fontSize: sat ? 18 : 15, color: done || on ? C.white : sat ? C.brassInk : C.muted }}>{done ? "✓" : d}</Text>
      </Pressable>
    </React.Fragment>;
  })}</View>;
}

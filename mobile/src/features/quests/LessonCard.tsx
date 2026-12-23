// One quick Mandarin question, asked by the Letter Keeper on the quest card before the quest's own question:
// listen and pick, build a sentence, or read a sign. A miss comes back in a new order until it is right.
import React, { useEffect, useRef, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { ArtIcon } from "../../components/ArtIcon";
import { haptics } from "../../components/haptics";
import { lessonRight, reshuffle, wordOf, type Lesson, type Word } from "../../services/mandarin";
import { canSpeak, hush, say } from "../../services/speech";
import { C, sans, serif } from "../../theme";
import { stickerSource } from "../stickers/stickerArt";
import { KeeperSay, LESSON, optStyle, optText, ResultBar, type Mood } from "./LessonFx";
import { QuestScroll } from "./QuestCard";
import { useLessonText } from "./lessonStrings";

export function LessonCard({ lesson, tag, zh, still, busy, onRight, onMiss }: {
  lesson: Lesson; /** The quest's own line above the Keeper. */ tag: string; zh: boolean; still: boolean; busy: boolean;
  onRight: () => void; onMiss: () => void;
}) {
  const t = useLessonText();
  const [order, setOrder] = useState(lesson.options);
  const [picked, setPicked] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<boolean | null>(null);
  // Without a Mandarin voice on the device, a listening question shows the word instead of playing it.
  const [voice, setVoice] = useState<boolean | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { kind } = lesson;
  const over = verdict !== null;
  const mood: Mood = verdict === null ? "idle" : verdict ? "yay" : "sad";
  const sayLine = () => say(lesson.text_zh);

  useEffect(() => {
    let on = true;
    void canSpeak().then((ok) => { if (!on) return; setVoice(ok); if (ok && kind === "listen") sayLine(); });
    return () => { on = false; clearTimeout(timer.current); hush(); };
  }, []);

  const check = (answer: string[]) => {
    const right = lessonRight(lesson, answer);
    setPicked(answer);
    setVerdict(right);
    if (right) void haptics.success(); else { void haptics.warn(); onMiss(); }
    if (voice) timer.current = setTimeout(sayLine, 350);
  };
  const again = () => { void haptics.tap(); clearTimeout(timer.current); setOrder(reshuffle(order)); setPicked([]); setVerdict(null); if (voice && kind === "listen") sayLine(); };
  const tapTile = (id: string) => {
    if (over) return;
    void haptics.tick();
    if (picked.includes(id)) { setPicked(picked.filter((x) => x !== id)); return; }
    if (voice) say(wordOf(lesson, id)?.zh ?? "");
    setPicked([...picked, id]);
  };

  const meaning = lesson.answer.length === 1 ? wordOf(lesson, lesson.answer[0]!)?.en : undefined;
  return <>
    <QuestScroll key={lesson.lesson_id} answered={over}>
      <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 12, fontWeight: "700", letterSpacing: .6, color: C.blue }}>{tag}</Text>
      <KeeperSay mood={mood}><Text style={{ fontFamily: serif, fontSize: 18, lineHeight: 26, fontWeight: "700", color: C.ink }}>{zh ? lesson.prompt_zh : lesson.prompt_en}</Text></KeeperSay>

      {kind === "listen" && (voice === false
        ? <Hanzi zh={lesson.text_zh} pinyin={lesson.text_pinyin} />
        : <Pressable accessibilityRole="button" accessibilityLabel={t.hear} onPress={sayLine}
          style={({ pressed }) => ({ alignSelf: "center", width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: C.blue, borderBottomWidth: pressed ? 0 : 4, borderBottomColor: LESSON.rightDark, marginTop: pressed ? 4 : 0, marginBottom: 4 })}>
          <ArtIcon name="speaker" size={34} color={C.white} />
        </Pressable>)}

      {/* A Taipei street sign, so reading it here is reading it there. */}
      {kind === "sign" && <View style={{ alignSelf: "center", backgroundColor: "#1E6B4A", borderRadius: 10, borderWidth: 3, borderColor: C.white, paddingVertical: 12, paddingHorizontal: 26, marginBottom: 6, shadowColor: C.ink, shadowOpacity: .2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }}>
        <Text style={{ fontFamily: sans, fontSize: 32, fontWeight: "900", color: C.white }}>{lesson.text_zh}</Text>
      </View>}

      {kind === "build" ? <>
        <View accessibilityLabel={t.sentence} style={{ minHeight: 78, flexDirection: "row", flexWrap: "wrap", gap: 8, paddingBottom: 8, borderBottomWidth: 2, borderBottomColor: C.line }}>
          {picked.map((id) => <Tile key={id} word={wordOf(lesson, id)!} state={verdict === null ? "picked" : verdict ? "right" : "wrong"} off={over} onPress={() => tapTile(id)} />)}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, paddingTop: 4 }}>
          {order.map((id) => <View key={id} style={{ opacity: picked.includes(id) ? .25 : 1 }}><Tile word={wordOf(lesson, id)!} state="plain" off={over || picked.includes(id)} onPress={() => tapTile(id)} /></View>)}
        </View>
        {!over && <Pressable accessibilityRole="button" accessibilityState={{ disabled: !picked.length }} disabled={!picked.length} onPress={() => check(picked)}
          style={({ pressed }) => ({ alignItems: "center", justifyContent: "center", minHeight: 50, borderRadius: 16, marginTop: pressed ? 8 : 4, backgroundColor: picked.length ? C.blue : LESSON.rest, borderBottomWidth: pressed ? 0 : 4, borderBottomColor: picked.length ? LESSON.rightDark : C.line })}>
          <Text style={{ fontFamily: sans, fontSize: 16, fontWeight: "800", color: picked.length ? C.white : C.muted }}>{t.check}</Text>
        </Pressable>}
      </> : <View style={{ gap: 8 }}>
        {order.map((id) => {
          const w = wordOf(lesson, id)!, chosen = picked[0] === id, answer = lesson.answer[0] === id;
          // A miss doesn't give the answer's place away in colour: the bar says it, and the question comes back.
          const look = over && chosen ? (answer ? "right" : "wrong") : "plain";
          const art = w.picture ? stickerSource(w.picture) : undefined;
          return <Pressable key={id} accessibilityRole="button" accessibilityLabel={w.en} accessibilityState={{ selected: chosen, disabled: over || voice === null }} disabled={over || voice === null} onPress={() => check([id])}
            style={({ pressed }) => [optStyle(look, pressed, over), { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }, over && !chosen ? { opacity: .35 } : null]}>
            {!!art && <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: 38, height: 38 }} />}
            <Text style={optText(look)}>{w.en}{look === "right" ? "  ✓" : ""}</Text>
          </Pressable>;
        })}
      </View>}
    </QuestScroll>
    {over && <ResultBar ok={verdict} still={still} title={verdict ? t.right : t.miss} sub={`${lesson.text_zh} · ${lesson.text_pinyin}${meaning ? ` · ${meaning}` : ""}`}
      action={verdict ? t.next : t.again} onPress={verdict ? () => { if (!busy) onRight(); } : again} />}
  </>;
}

const Hanzi = ({ zh, pinyin }: { zh: string; pinyin: string }) => <View style={{ alignItems: "center", paddingBottom: 6 }}>
  <Text style={{ fontFamily: serif, fontSize: 32, color: C.ink }}>{zh}</Text>
  <Text style={{ fontFamily: sans, fontSize: 15, color: C.blue }}>{pinyin}</Text>
</View>;

function Tile({ word, state, off, onPress }: { word: Word; state: "plain" | "picked" | "right" | "wrong"; off: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${word.zh}, ${word.en}`} disabled={off} onPress={onPress}
    style={({ pressed }) => [optStyle(state, pressed, off), { alignItems: "center", paddingVertical: 7, paddingHorizontal: 13 }]}>
    <Text style={{ fontFamily: serif, fontSize: 20, color: C.ink }}>{word.zh}</Text>
    <Text style={{ fontFamily: sans, fontSize: 12, color: C.blue }}>{word.pinyin}</Text>
    <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{word.en}</Text>
  </Pressable>;
}

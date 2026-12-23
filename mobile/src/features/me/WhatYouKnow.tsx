// What the hunts have taught you: three progress bars and every word learned, each one tappable to hear it.
import React, { useCallback, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { ArtIcon } from "../../components/ArtIcon";
import { haptics } from "../../components/haptics";
import { goHome } from "../../navigation";
import { mandarin, MANDARIN_CITY, type Learning } from "../../services/mandarin";
import { canSpeak, say } from "../../services/speech";
import { C, sans, serif, shadows } from "../../theme";
import { Btn } from "../journey/JourneyControls";
import { useLessonText } from "../quests/lessonStrings";
import { stickerSource } from "../stickers/stickerArt";

const box = { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line };
export function WhatYouKnow() {
  const t = useLessonText();
  const [know, setKnow] = useState<Learning | null>(null);
  useFocusEffect(useCallback(() => {
    let on = true;
    void canSpeak();
    void mandarin.learning(MANDARIN_CITY).then((k) => { if (on) setKnow(k); }).catch(() => {});
    return () => { on = false; };
  }, []));
  if (!know) return null;
  return <View style={{ gap: 12 }}>
    <View style={{ ...box, flexDirection: "row", paddingVertical: 16, ...shadows.card }}>
      {[[know.streak, t.streak], [know.hunts_done, t.hunts]].map(([n, label]) => <View key={label} style={{ flex: 1, alignItems: "center" }}>
        <Text style={{ fontFamily: serif, fontSize: 26, color: C.plum }}>{n}</Text>
        <Text style={{ fontFamily: sans, color: C.muted }}>{label}</Text>
      </View>)}
    </View>
    <View style={{ ...box, padding: 16, gap: 14 }}>
      <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 19, color: C.ink }}>{t.know}</Text>
      {know.topics.map((p) => <View key={p.topic} accessible accessibilityLabel={`${t.topic[p.topic]} ${p.known} / ${p.total}`} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ width: 74, fontFamily: sans, fontSize: 15, color: C.ink }}>{t.topic[p.topic]}</Text>
        <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: "#E6EBF1", overflow: "hidden" }}>
          <View style={{ width: `${p.total ? Math.min(100, p.known / p.total * 100) : 0}%`, height: 10, borderRadius: 5, backgroundColor: C.blue }} />
        </View>
        <Text style={{ minWidth: 48, textAlign: "right", fontFamily: sans, fontSize: 13, color: C.muted }}>{p.known} / {p.total}</Text>
      </View>)}
      {know.words.length ? <>
        <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 17, color: C.ink, paddingTop: 4 }}>{t.words(know.words.length)}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {know.words.map((w) => {
            const art = w.picture ? stickerSource(w.picture) : undefined;
            return <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={t.hearWord(`${w.zh}, ${w.en}`)} onPress={() => { void haptics.tap(); say(w.zh); }}
              style={({ pressed }) => ({ flexGrow: 1, flexBasis: "30%", maxWidth: 180, minHeight: 112, alignItems: "center", justifyContent: "center", padding: 8, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, backgroundColor: pressed ? "#EEF3F9" : C.white })}>
              {art ? <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: 40, height: 40 }} /> : <ArtIcon name="speaker" size={24} color={C.blue} />}
              <Text style={{ fontFamily: serif, fontSize: 18, color: C.ink, textAlign: "center" }}>{w.zh}</Text>
              <Text style={{ fontFamily: sans, fontSize: 12, color: C.blue, textAlign: "center" }}>{w.pinyin}</Text>
              <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted, textAlign: "center" }}>{w.en}</Text>
            </Pressable>;
          })}
        </View>
      </> : <Btn title={t.play} onPress={() => goHome({ hunt: MANDARIN_CITY })} />}
    </View>
  </View>;
}

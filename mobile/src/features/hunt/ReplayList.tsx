// Replays of runs on foot. City Hunt replays people shared are public, behind the Replays button on the home screen; a
// private hunt's are only on its own card. One tap plays one on the map.
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { haptics } from "../../components/haptics";
import { SealLoader } from "../../components/SealLoader";
import { clockText } from "../../services/huntClock";
import { publicReplays, savedRoutes, type Replay, type Run } from "../../services/onFoot";
import { C, sans, serif, shadows, spacing } from "../../theme";
import { Btn } from "./HuntViews";
import { useOnFootText } from "./onFootStrings";
import { Sheet } from "./PrivateHuntViews";

const FACES = 5;

/** The runs that have something to watch, newest first. */
export function useReplays(runs: Run[], on: boolean): Replay[] {
  const [found, setFound] = useState<Replay[]>([]);
  const key = runs.map((r) => `${r.kind}:${r.id}:${r.finished_at}`).join();
  useEffect(() => {
    if (!on) return;
    let live = true;
    const newest = [...runs].sort((a, b) => Date.parse(b.finished_at!) - Date.parse(a.finished_at!));
    void Promise.all(newest.map((run) => savedRoutes.list(run).then((list) => ({ run, list }), () => ({ run, list: [] }))))
      .then((all) => { if (live) setFound(all.filter((x) => x.list.length)); });
    return () => { live = false; };
  }, [key, on]);
  return found;
}

/** The Replays button on the home screen: a few City Hunt replays, picked at random by the server from the ones people shared. */
export function PublicReplays({ zh, avatar, onPlay, onClose }: { zh: boolean; avatar?: Record<string, unknown> | null; onPlay: (r: Replay) => void; onClose: () => void }) {
  const t = useOnFootText();
  const [replays, setReplays] = useState<Replay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); publicReplays.list().then(setReplays, () => setFailed(true)); };
  useEffect(load, []);
  return <Sheet visible title={t.replays} onClose={onClose}>
    <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: 4, paddingBottom: spacing.xl, gap: spacing.md }}>
      {failed ? <View style={{ gap: spacing.md, paddingVertical: spacing.lg }}>
        <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 14, color: C.wax, textAlign: "center" }}>{t.failed}</Text>
        <Btn quiet title={t.retry} onPress={load} />
      </View>
        : !replays ? <View style={{ paddingVertical: spacing.xl, alignItems: "center" }}><SealLoader /></View>
        : <ReplayList replays={replays} zh={zh} avatar={avatar} onPlay={onPlay} />}
    </ScrollView>
  </Sheet>;
}

function ReplayList({ replays, zh, avatar, onPlay }: { replays: Replay[]; zh: boolean; avatar?: Record<string, unknown> | null; onPlay: (r: Replay) => void }) {
  const t = useOnFootText();
  if (!replays.length) return <View style={{ alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xl }}>
    <ArtIcon name="map" size={40} color={C.blue} />
    <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{t.noReplays}</Text>
  </View>;
  return <>{replays.map((r) => {
    const name = zh ? r.run.name_zh : r.run.name_en, best = Math.min(...r.list.map((x) => x.duration_s));
    return <Pressable key={`${r.run.kind}:${r.run.id}`} accessibilityRole="button" accessibilityLabel={`${t.replay}, ${name}`} onPress={() => { void haptics.tap(); onPlay(r); }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, opacity: pressed ? .85 : 1, ...shadows.card })}>
      <View style={{ flex: 1, gap: 8 }}>
        <Text numberOfLines={2} style={{ fontFamily: serif, fontSize: 18, lineHeight: 24, color: C.ink }}>{name}</Text>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {r.list.slice(0, FACES).map((x, i) => <View key={x.id} style={{ marginLeft: i ? -8 : 0, borderRadius: 17, borderWidth: 2, borderColor: C.white }}><Avatar avatar={x.you ? avatar : x.avatar} size={30} /></View>)}
          <Text style={{ marginLeft: 10, fontFamily: sans, fontSize: 13, color: C.muted }}>{t.best(clockText(best))}</Text>
        </View>
      </View>
      <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: C.blue }}>
        <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12-7.4a1 1 0 0 0 0-1.72l-12-7.4A1 1 0 0 0 7 4.6Z" fill={C.white} /></Svg>
      </View>
    </Pressable>;
  })}</>;
}

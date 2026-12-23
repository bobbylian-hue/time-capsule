// The Replays tab of the Quest sheet: every finished run on foot with saved routes. One tap plays it on the map.
import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { haptics } from "../../components/haptics";
import { clockText } from "../../services/huntClock";
import { savedRoutes, type Run, type SavedRoute } from "../../services/onFoot";
import { C, sans, serif, shadows, spacing } from "../../theme";
import { useOnFootText } from "./onFootStrings";

const FACES = 5;
export type Replay = { run: Run; list: SavedRoute[] };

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

export function ReplayList({ replays, zh, avatar, onPlay }: { replays: Replay[]; zh: boolean; avatar?: Record<string, unknown> | null; onPlay: (r: Replay) => void }) {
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

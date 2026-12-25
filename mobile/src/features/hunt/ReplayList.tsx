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
import { Btn, Tab } from "./HuntViews";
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

/** The Replays button on the home screen. Everyone: a few City Hunt replays, picked at random by the server from the ones
 *  people shared. Mine: every replay I share, of any hunt, so I can always take one down. */
export function PublicReplays({ zh, avatar, onPlay, onClose }: { zh: boolean; avatar?: Record<string, unknown> | null; onPlay: (r: Replay) => void; onClose: () => void }) {
  const t = useOnFootText();
  const [tab, setTab] = useState<"everyone" | "mine">("everyone");
  const [found, setFound] = useState<{ everyone?: Replay[] | "failed"; mine?: Replay[] | "failed" }>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const load = async () => {
    const [everyone, mine] = await Promise.all([publicReplays.list(), publicReplays.mine()].map((x) => x.catch(() => "failed" as const)));
    setFound({ everyone, mine });
  };
  useEffect(() => { void load(); }, []);
  const remove = async (r: Replay) => {
    if (busy) return;
    setBusy(true); setFailed(false);
    try { await savedRoutes.remove(r.list[0]!.id); void haptics.success(); await load(); }
    catch { void haptics.warn(); setFailed(true); }
    finally { setBusy(false); }
  };
  const replays = found[tab];
  return <Sheet visible title={t.replays} onClose={onClose}>
    <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
      {(["everyone", "mine"] as const).map((k) => <Tab key={k} title={t[k]} count={0} active={tab === k} onPress={() => { setTab(k); setFailed(false); }} />)}
    </View>
    <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: 4, paddingBottom: spacing.xl, gap: spacing.md }}>
      {failed && <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 14, color: C.wax, textAlign: "center" }}>{t.failed}</Text>}
      {replays === "failed" ? <View style={{ gap: spacing.md, paddingVertical: spacing.lg }}>
        <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 14, color: C.wax, textAlign: "center" }}>{t.failed}</Text>
        <Btn quiet title={t.retry} onPress={() => { setFound({}); void load(); }} />
      </View>
        : !replays ? <View style={{ paddingVertical: spacing.xl, alignItems: "center" }}><SealLoader /></View>
        : <ReplayList replays={replays} zh={zh} avatar={avatar} onPlay={onPlay} onRemove={tab === "mine" ? (r) => void remove(r) : undefined} busy={busy} />}
    </ScrollView>
  </Sheet>;
}

function ReplayList({ replays, zh, avatar, onPlay, onRemove, busy }: { replays: Replay[]; zh: boolean; avatar?: Record<string, unknown> | null; onPlay: (r: Replay) => void; onRemove?: (r: Replay) => void; busy: boolean }) {
  const t = useOnFootText();
  if (!replays.length) return <View style={{ alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xl }}>
    <ArtIcon name="map" size={40} color={C.blue} />
    <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{t.noReplays}</Text>
  </View>;
  return <>{replays.map((r) => {
    const name = zh ? r.run.name_zh : r.run.name_en, best = Math.min(...r.list.map((x) => x.duration_s));
    return <View key={r.list[0]!.id}><Pressable accessibilityRole="button" accessibilityLabel={`${t.replay}, ${name}`} onPress={() => { void haptics.tap(); onPlay(r); }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, opacity: pressed ? .85 : 1, ...shadows.card })}>
      <View style={{ flex: 1, gap: 8 }}>
        <Text numberOfLines={2} style={{ fontFamily: serif, fontSize: 18, lineHeight: 24, color: C.ink }}>{name}</Text>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {r.list.slice(0, FACES).map((x, i) => <View key={x.id} style={{ marginLeft: i ? -8 : 0, borderRadius: 17, borderWidth: 2, borderColor: C.white }}><Avatar avatar={x.you ? avatar : x.avatar} size={30} /></View>)}
          <Text style={{ marginLeft: 10, fontFamily: sans, fontSize: 13, color: C.muted }}>{onRemove ? clockText(best) : t.best(clockText(best))}</Text>
        </View>
      </View>
      <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: C.blue }}>
        <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12-7.4a1 1 0 0 0 0-1.72l-12-7.4A1 1 0 0 0 7 4.6Z" fill={C.white} /></Svg>
      </View>
    </Pressable>
      {onRemove && <Pressable accessibilityRole="button" accessibilityLabel={`${t.remove}, ${name}`} disabled={busy} onPress={() => onRemove(r)} style={{ alignSelf: "flex-end", minHeight: 40, justifyContent: "center", paddingHorizontal: 6 }}>
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax, textDecorationLine: "underline" }}>{t.remove}</Text>
      </Pressable>}
    </View>;
  })}</>;
}

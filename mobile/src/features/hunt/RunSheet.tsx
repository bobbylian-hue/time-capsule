// A finished run on foot: the total time, the punch card, and the choice to save the route you walked.
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { haptics } from "../../components/haptics";
import { clockText } from "../../services/huntClock";
import { runRecorder, savedRoutes, totalTime, type RoutePoint, type Run, type SavedRoute } from "../../services/onFoot";
import { C, sans, serif, spacing } from "../../theme";
import { Btn } from "./HuntViews";
import { useEventText } from "./eventStrings";
import { useOnFootText } from "./onFootStrings";
import { PunchCard } from "./PunchCard";
import { Sheet } from "./PrivateHuntViews";

export function RunSheet({ run, zh, onReplay, onAgain, onRemember, onClose }: {
  run: Run; zh: boolean; onReplay: (list: SavedRoute[]) => void;
  /** Given when this run can be started over. */
  onAgain?: () => void;
  /** Given when the hunt has a group capsule I may still add to. */
  onRemember?: () => void; onClose: () => void;
}) {
  const t = useOnFootText();
  const [route, setRoute] = useState<RoutePoint[]>([]);
  const [list, setList] = useState<SavedRoute[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const refresh = () => savedRoutes.list(run).then(setList, () => {});
  useEffect(() => { void runRecorder.route(run).then(setRoute); void refresh(); }, [run.kind, run.id, run.started_at]);
  const total = totalTime(run);
  // This run's route; an earlier run of mine only when this one wasn't saved. A route still on the phone isn't saved yet.
  const saved = list.find((r) => r.you && r.duration_s === total) ?? list.find((r) => r.you);
  const act = async (what: () => Promise<void>, done: string) => {
    if (busy) return;
    setBusy(true); setNote("");
    try { await what(); void haptics.success(); setNote(done); await refresh(); }
    catch { void haptics.warn(); setNote(t.failed); }
    finally { setBusy(false); }
  };
  const save = () => act(async () => { await savedRoutes.save(run, route); await runRecorder.forget(run); setRoute([]); }, t.saved);
  const remove = () => act(() => savedRoutes.remove(saved!.id), t.removed);

  return <Sheet visible title={zh ? run.name_zh : run.name_en} onClose={onClose}>
    <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md }}>
      {total != null && <View style={{ alignItems: "center", gap: 2 }}>
        <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{t.total}</Text>
        <Text style={{ fontFamily: serif, fontSize: 40, lineHeight: 48, color: C.ink }}>{clockText(total)}</Text>
      </View>}
      <PunchCard run={run} zh={zh} />
      {onRemember && <RememberButton onPress={onRemember} />}
      {!!list.length && <Btn quiet={!!onRemember} title={t.replay} disabled={busy} onPress={() => onReplay(list)} />}
      {onAgain && <Btn quiet title={t.again} disabled={busy} onPress={onAgain} />}
      {route.length > 1 && <View style={{ gap: 6 }}>
        <Btn quiet title={t.save} disabled={busy} onPress={() => void save()} />
        <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted, textAlign: "center" }}>{t.seenBy[run.kind]}</Text>
      </View>}
      {!!note && <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 13, color: note === t.failed ? C.wax : C.blue, textAlign: "center" }}>{note}</Text>}
      {!!saved && route.length < 2 && <Pressable accessibilityRole="button" disabled={busy} onPress={() => void remove()} hitSlop={10} style={{ alignSelf: "center", paddingVertical: 8 }}>
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax, textDecorationLine: "underline" }}>{t.remove}</Text>
      </Pressable>}
    </ScrollView>
  </Sheet>;
}
function RememberButton({ onPress }: { onPress: () => void }) {
  const e = useEventText();
  return <Btn title={e.remember} onPress={onPress} />;
}

// The Hunts page's City Hunts tab (map builder R3): one city's hunts. New City Hunt and each row open the city
// map in hunt mode, where the hunt is built.
import React from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useLanguage } from "../../i18n";
import { can } from "../../services/admin";
import { cityHuntAdmin, isOpenDaily, type HuntStatus } from "../../services/cityHuntAdmin";
import { C, sans, serif, spacing } from "../../theme";
import { useAdmin } from "./AdminShell";
import { useCityHuntText } from "./cityHuntStrings";
import { AButton, Card, Empty, Failed, Loading, Pill, shortDate, useLoad } from "./ui";

export const huntTone = (s: HuntStatus) => s === "live" ? "blue" : s === "staff" ? "brass" : "plum";
export const openHunt = (region: string, hunt: string) => router.push(`/admin/city/${region}?hunt=${encodeURIComponent(hunt)}` as any);

export function CityHuntList({ region }: { region: string }) {
  const t = useCityHuntText();
  const { language } = useLanguage();
  const zh = language === "zh";
  const { role } = useAdmin();
  const list = useLoad(() => cityHuntAdmin.list(region), [region]);
  return <View style={{ gap: spacing.md }}>
    {can(role, "edit") && <View style={{ alignItems: "flex-start" }}>
      <AButton small title={t.add} onPress={() => openHunt(region, "new")} />
    </View>}
    {list.error ? <Failed onRetry={list.reload} />
      : !list.data ? <Loading />
      : !list.data.length ? <Empty text={t.empty} />
      : <Card style={{ padding: 0, gap: 0 }}>
          {list.data.map((h, i) => <Pressable key={h.id} accessibilityRole="button" onPress={() => openHunt(region, h.id)}
            style={({ hovered }: any) => ({ padding: spacing.md, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, backgroundColor: hovered ? "#F1F5FA" : "transparent" })}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
              <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{zh ? h.name_zh : h.name_en}</Text>
              <Pill tone={huntTone(h.status) as any} label={t.status[h.status]} />
            </View>
            <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>
              {[zh ? h.landmark.name_zh : h.landmark.name_en, t.quests(h.quest_count),
                ...(h.status === "live" ? [t.playersToday(h.players_today), t.finishes(h.finishes)] : []),
                isOpenDaily(h.ends_at) ? t.openDaily : `${shortDate(h.starts_at, language)} – ${shortDate(h.ends_at, language)}`].join(" · ")}
            </Text>
          </Pressable>)}
        </Card>}
  </View>;
}

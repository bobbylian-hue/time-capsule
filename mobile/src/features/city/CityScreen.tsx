// A friend's city: the same map as yours, just to look at. Your own city is Today's Hunt (useCityGame.tsx).
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArtIcon } from "../../components/ArtIcon";
import { useLanguage } from "../../i18n";
import { goBack } from "../../navigation";
import { CityError, cityLevel, cityLevels, cityPeople, LEVELS_CITY, type CityState } from "../../services/cityLevels";
import { CITIES } from "../../services/cityPuzzle";
import { MAP_PMTILES_URL } from "../../services/publicCapsule";
import { C, sans, serif, shadows, spacing } from "../../theme";
import { Chip } from "../journey/JourneyControls";
import { LiveMap } from "../journey/live/LiveMap";
import { mapHtml } from "../journey/live/mapHtml";
import type { LiveMapHandle } from "../journey/live/types";
import { Pill } from "../stickers/StickerBits";
import { useCityText } from "./cityStrings";
import { CapsuleRow } from "./Capsules";
import { LevelBadge, useCityPaint } from "./useCityGame";

export default function CityScreen() {
  const { friend, name } = useLocalSearchParams<{ friend: string; name?: string }>();
  // Another person's city is a new page, so nothing of the last one shows through.
  return <City key={friend} friend={friend} name={name ?? ""} />;
}

function City({ friend, name }: { friend: string; name: string }) {
  const x = useCityText();
  const { t } = useLanguage();
  const [city, setCity] = useState<CityState | null>(null);
  const [failed, setFailed] = useState<"load" | "not_friends" | null>(null);
  const map = useRef<LiveMapHandle>(null);
  const load = useCallback(() => {
    let on = true;
    setFailed(null);
    cityLevels.friend(LEVELS_CITY, friend).then((c) => { if (on) setCity(c); }, (e) => { if (on) setFailed(e instanceof CityError && e.code === "not_friends" ? "not_friends" : "load"); });
    return () => { on = false; };
  }, [friend]);
  useEffect(() => load(), [load]);
  const html = useMemo(() => mapHtml({ pmtiles: MAP_PMTILES_URL, center: CITIES.find((c) => c.id === LEVELS_CITY)!, follow: false, city: true }), []);
  const paint = useCityPaint(city);
  const state = useMemo(() => ({ you: null, reach: 0, pins: [], city: paint && { ...paint, show: true } }), [paint]);
  useEffect(() => { if (paint) map.current?.motion({ type: "cityView" }); }, [!!paint]);

  return <View style={{ flex: 1, backgroundColor: C.paper }}>
    <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}><LiveMap ref={map} html={html} state={state} onSelect={() => {}} /></View>
    <SafeAreaView edges={["top", "bottom"]} pointerEvents="box-none" style={{ flex: 1, justifyContent: "space-between" }}>
      <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Chip onPress={goBack} label={t("back")}><ArtIcon name="back" size={20} /></Chip>
        {!!city && <View style={{ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingLeft: 7, paddingRight: 16, borderRadius: 24, backgroundColor: "rgba(246,248,251,.94)", ...shadows.card }}>
          <LevelBadge level={cityLevel(city)} />
          <View style={{ flexShrink: 1 }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ fontFamily: serif, fontSize: 16, lineHeight: 20, color: C.ink }}>{x.theirs(name)}</Text>
            <Text style={{ fontFamily: sans, fontSize: 12, lineHeight: 16, color: C.muted }}>{x.people(cityPeople(city))}</Text>
          </View>
        </View>}
      </View>
      <View pointerEvents="box-none" style={{ width: "100%", maxWidth: 520, alignSelf: "center", padding: spacing.md }}>
        {failed ? <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: 20, backgroundColor: C.white, ...shadows.card }}>
          <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 15, color: C.wax, textAlign: "center" }}>{failed === "not_friends" ? x.notFriends : x.failed}</Text>
          {failed === "load" && <Pill title={x.retry} onPress={() => { load(); }} />}
        </View> : !!city && <View style={{ gap: spacing.md }}><CapsuleRow city={city} /><Pill title={x.back} onPress={() => router.dismissTo("/")} /></View>}
      </View>
    </SafeAreaView>
  </View>;
}

// The Sticker book (貼紙簿): the dock's first button when stickers are on, in place of Passport (Roy, 2026-12-11).
// Two tabs: My stickers by city, with level up, and Packs, the sticker shop. The vessel Shop stays where it is.
import React, { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { BackButton, Screen } from "../../components/Screen";
import { goBack } from "../../navigation";
import { C, serif } from "../../theme";
import { CoinCount } from "./StickerBits";
import { StickerShop } from "./StickerShop";
import { useStickerText } from "./strings";

export default function StickerBook() {
  const s = useStickerText();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [coins, setCoins] = useState<number | null>(null);
  return <Screen>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <BackButton label={s.close} onPress={goBack} />
      <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 20, color: C.ink }}>{s.book}</Text>
      <View style={{ minWidth: 60, alignItems: "flex-end" }}><CoinCount n={coins} /></View>
    </View>
    <StickerShop book tab={tab === "packs" ? "packs" : undefined} onCoins={setCoins} />
  </Screen>;
}

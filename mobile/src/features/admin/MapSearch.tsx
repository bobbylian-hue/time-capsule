// The admin map's search box: an address or place name, coordinates, or a Google Maps link. It only moves the map
// and marks the spot; placing still happens by tapping, so every place gets the usual checks.
import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useLanguage } from "../../i18n";
import { parseCoords, parseMapsLink, searchPlaces, type Found } from "../../services/placeSearch";
import { C, radii, sans } from "../../theme";
import { useMapBuilderText } from "./mapBuilderStrings";

export function MapSearch({ near, onFound, onClear }: {
  near: { lat: number; lng: number };
  onFound: (p: { lat: number; lng: number }) => void;
  onClear: () => void;
}) {
  const mb = useMapBuilderText();
  const { language } = useLanguage();
  const [text, setText] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = (p: { lat: number; lng: number }) => { setResults([]); setProblem(null); onFound(p); };
  const search = async () => {
    const q = text.trim();
    if (!q || busy) return;
    const point = parseCoords(q);
    if (point) return go(point);
    const link = parseMapsLink(q);
    if (link === "short") { setResults([]); setProblem(mb.searchShort); return; }
    if (link) return go(link);
    setBusy(true); setProblem(null);
    try {
      const found = await searchPlaces(q, near, language);
      if (found.length === 1) go(found[0]);
      else { setResults(found); if (!found.length) setProblem(mb.searchNone); }
    } catch { setResults([]); setProblem(mb.searchFailed); }
    finally { setBusy(false); }
  };
  const clear = () => { setText(""); setResults([]); setProblem(null); onClear(); };
  return <View style={{ width: "100%", maxWidth: 380, backgroundColor: C.white, borderRadius: radii.md, borderWidth: 1, borderColor: C.line,
    shadowColor: C.ink, shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, overflow: "hidden" }}>
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text style={{ paddingLeft: 12, fontSize: 14, color: C.muted }}>⌕</Text>
      <TextInput value={text} onChangeText={(v) => { setText(v); if (!v) clear(); }} onSubmitEditing={search} returnKeyType="search"
        placeholder={mb.search} placeholderTextColor={C.muted} accessibilityLabel={mb.search} autoCapitalize="none" autoCorrect={false}
        style={{ flex: 1, fontFamily: sans, fontSize: 14, color: C.ink, paddingHorizontal: 8, paddingVertical: 10, opacity: busy ? 0.6 : 1 }} />
      {!!text && <Pressable accessibilityRole="button" accessibilityLabel={mb.searchClear} onPress={clear} hitSlop={8} style={{ paddingHorizontal: 12, paddingVertical: 8 }}>
        <Text style={{ fontSize: 15, color: C.muted }}>✕</Text>
      </Pressable>}
    </View>
    {results.map((r, i) => <Pressable key={`${r.lat},${r.lng},${i}`} accessibilityRole="button" onPress={() => go(r)}
      style={({ hovered }: any) => ({ paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: hovered ? "#F1F5FA" : C.white })}>
      <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{r.label}</Text>
      {!!r.sub && <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{r.sub}</Text>}
    </Pressable>)}
    {!!problem && <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 13, color: C.wax, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line }}>{problem}</Text>}
  </View>;
}

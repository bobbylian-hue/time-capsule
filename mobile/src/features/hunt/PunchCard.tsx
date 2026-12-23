// The card you punch at every place of a hunt on foot: a box per stop, stamped in wax red with the time.
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import { clockText } from "../../services/huntClock";
import { punchTime, type Run } from "../../services/onFoot";
import { C, radii, sans, serif } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import { useOnFootText } from "./onFootStrings";

/** `fresh` is the stop punched just now: its hole lands as you watch. */
export function PunchCard({ run, zh, fresh }: { run: Run; zh: boolean; fresh?: string | null }) {
  const t = useOnFootText();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
    {run.stops.map((s) => {
      const at = punchTime(run, s), done = !!s.at || s.id === fresh, time = at == null ? null : clockText(at);
      return <View key={s.id} accessible accessibilityLabel={t.stop(s.n, zh ? s.name_zh : s.name_en, time)}
        style={{ width: 62, height: 66, alignItems: "center", justifyContent: "space-between", paddingVertical: 5, borderRadius: radii.sm, borderWidth: 1.5, borderStyle: done ? "solid" : "dashed", borderColor: done ? C.wax : C.line, backgroundColor: C.white }}>
        <Text style={{ alignSelf: "flex-start", marginLeft: 6, fontFamily: serif, fontSize: 12, lineHeight: 14, color: done ? C.ink : C.muted }}>{s.n}</Text>
        {done ? <Holes seed={s.n} land={s.id === fresh} /> : <View style={{ height: 24 }} />}
        <Text style={{ fontFamily: sans, fontSize: 11, lineHeight: 14, color: C.muted }}>{time ?? " "}</Text>
      </View>;
    })}
  </View>;
}

/** Every control's punch leaves its own pattern of needle holes, as on a real orienteering card. */
const PATTERNS = [[0, 2, 4, 6, 8], [1, 3, 4, 5, 7], [0, 1, 2, 4, 7], [0, 3, 4, 5, 8], [2, 3, 5, 6, 8], [0, 1, 5, 6, 7], [1, 2, 3, 6, 8], [0, 2, 3, 7, 8]];
function Holes({ seed, land }: { seed: number; land: boolean }) {
  const reduced = useReducedMotion();
  const press = useRef(new Animated.Value(land && !reduced ? 0 : 1)).current;
  useEffect(() => {
    if (!land || reduced) return;
    const a = Animated.timing(press, { toValue: 1, duration: 320, delay: 150, easing: Easing.out(Easing.back(2)), useNativeDriver: Platform.OS !== "web" });
    a.start();
    return () => a.stop();
  }, [land, reduced]);
  const on = PATTERNS[(seed - 1) % PATTERNS.length]!;
  return <Animated.View style={{ width: 24, height: 24, flexDirection: "row", flexWrap: "wrap", opacity: press, transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }] }}>
    {Array.from({ length: 9 }, (_, i) => <View key={i} style={{ width: 8, height: 8, alignItems: "center", justifyContent: "center" }}>
      {on.includes(i) && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.wax }} />}
    </View>)}
  </Animated.View>;
}

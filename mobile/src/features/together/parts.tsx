import React from "react";
import { Modal, Pressable, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Avatar } from "../../components/Avatar";
import { SEAL } from "../../components/DockIcons";
import { C, sans, serif, shadows } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import type { GroupPerson } from "../../services/groupCapsules";

/** Overlapping profile pictures, with +N once there are more than `max`. */
export function AvatarStack({ people, max = 3, size = 30, future }: { people: Pick<GroupPerson, "id" | "avatar">[]; max?: number; size?: number; future?: string }) {
  const shown = people.slice(0, max), extra = people.length - shown.length;
  return <View style={{ flexDirection: "row", alignItems: "center" }}>
    {shown.map((p, i) => <View key={p.id} style={{ marginLeft: i ? -size * 0.3 : 0, borderRadius: size, borderWidth: 1.5, borderColor: C.white }}><Avatar avatar={p.avatar} size={size} future={p.id === future} /></View>)}
    {extra > 0 && <View style={{ marginLeft: -size * 0.3, width: size + 3, height: size + 3, borderRadius: size, borderWidth: 1.5, borderColor: C.white, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: C.white, fontFamily: sans, fontSize: size * 0.36, fontWeight: "700" }}>+{extra}</Text>
    </View>}
  </View>;
}

/** Done: the WaxSteps done drop, a small wax seal with an embossed tick. */
export function WaxTick({ size = 22 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 68 68" fill="none">
    <Path d={SEAL} fill="#9A2E48" stroke="#74203A" strokeWidth={1.5} />
    <Circle cx={30} cy={29} r={21} fill="#BD4A66" opacity={0.5} />
    <Path d="M22 36 l8 8 l16 -18" stroke="#5E1529" strokeOpacity={0.5} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M22 35 l8 8 l16 -18" stroke="#FBF1E1" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

export function Hourglass({ size = 12, color = C.wax }: { size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 2h12M6 22h12M7 2c0 5 10 6 10 10S7 17 7 22M17 2c0 5-10 6-10 10s10 5 10 10" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>;
}

/** A pop-up box in the middle of the screen: title, optional people, message, then Cancel and the action. */
export function ConfirmBox({ open, title, body, people, cancel, action, danger = true, onCancel, onConfirm }: {
  open: boolean; title: string; body: string; people?: GroupPerson[]; cancel: string; action: string; danger?: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const reduced = useReducedMotion();
  return <Modal visible={open} transparent animationType={reduced ? "none" : "fade"} onRequestClose={onCancel}>
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={cancel} onPress={onCancel} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "#16263F77" }} />
      <View accessibilityRole="alert" style={{ width: "100%", maxWidth: 340, backgroundColor: C.white, borderRadius: 20, padding: 22, gap: 14, alignItems: "center", ...shadows.card }}>
        <Text style={{ fontFamily: serif, fontSize: 21, color: C.ink, textAlign: "center" }}>{title}</Text>
        {!!people?.length && <AvatarStack people={people} max={6} size={34} />}
        <Text style={{ fontFamily: sans, fontSize: 14, lineHeight: 21, color: "#4A5466", textAlign: "center" }}>{body}</Text>
        <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch", marginTop: 4 }}>
          <Pressable accessibilityRole="button" onPress={onCancel} style={({ pressed }) => ({ flex: 1, borderRadius: 999, borderWidth: 1.5, borderColor: C.blue, paddingVertical: 12, alignItems: "center", opacity: pressed ? .8 : 1 })}>
            <Text style={{ fontFamily: sans, color: C.blue, fontSize: 15 }}>{cancel}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onConfirm} style={({ pressed }) => ({ flex: 1, borderRadius: 999, backgroundColor: danger ? C.wax : C.blue, paddingVertical: 12, alignItems: "center", opacity: pressed ? .85 : 1 })}>
            <Text style={{ fontFamily: sans, color: C.white, fontSize: 15 }}>{action}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}

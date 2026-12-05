import React from "react";
import { Text, View } from "react-native";
import { ArtIcon } from "../../components/ArtIcon";
import { useLanguage } from "../../i18n";
import { type GroupCapsule } from "../../services/groupCapsules";
import { C, handwriting, sans, serif } from "../../theme";
import { formatDate } from "../capsule/model";
import { AvatarStack, Hourglass } from "./parts";
import { pickName, useTogetherText } from "./strings";

/** The inside of a Home card for a group capsule: the same layout as a 1→1 card, with the name,
 *  stacked pictures, and while writing a 寫信中 tag, my missing page and the deadline in wax. */
export function GroupCardBody({ g: cap, side, me, writing, vessel, headline, labels }: {
  g: GroupCapsule; side: "inbox" | "sent"; me: string; writing: boolean; vessel: React.ReactNode; headline: React.ReactNode;
  labels: { from: string; to: string; anywhere: string };
}) {
  const { language } = useLanguage();
  const g = useTogetherText();
  const name = (n: string) => pickName(n, language);
  const others = cap.writers.filter(w => w.id !== me);
  const mineMissing = writing && !cap.writers.find(w => w.id === me)?.wrote;
  // Inbox: from the writers. Sent: to one friend, or to everyone who writes.
  const people = side === "inbox" ? others : cap.recipient ? [cap.recipient] : cap.writers;
  const who = side === "inbox" ? g.andMore(name(others[0]?.name ?? ""), others.length - 1) : cap.recipient ? name(cap.recipient.name) : g.all;
  const short = new Date(cap.writes_until).toLocaleDateString(language === "zh" ? "zh-Hant" : "en", { month: "numeric", day: "numeric" });
  return <>
    <View style={{ height: 26, flexDirection: "row", gap: 8, alignItems: "center", maxWidth: "100%" }}>
      {writing && <View style={{ borderRadius: 999, borderWidth: 1, borderColor: C.wax, backgroundColor: "#FBEFF2", paddingHorizontal: 8, paddingVertical: 1 }}><Text style={{ color: C.wax, fontFamily: sans, fontSize: 11, fontWeight: "700" }}>{g.drafting}</Text></View>}
      <Text numberOfLines={1} style={{ color: C.plum, fontFamily: handwriting, fontSize: 16, flexShrink: 1 }}>{name(cap.name)}</Text>
    </View>
    {vessel}
    <View style={{ height: 84, alignItems: "center", justifyContent: "center", gap: 2 }}>
      {headline}
      {mineMissing && <Text style={{ color: C.wax, fontFamily: sans, fontSize: 13 }}>{g.notMine}</Text>}
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, maxWidth: "100%", marginBottom: 12 }}><ArtIcon name="pin" size={18} color="#4A5466" /><Text numberOfLines={1} style={{ color: "#4A5466", fontFamily: serif, fontSize: 15 }}>{labels.anywhere}</Text></View>
    <View style={{ width: "100%", borderTopWidth: 1, borderColor: C.line, paddingTop: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
        <Text style={{ color: C.muted, fontSize: 11 }}>{side === "inbox" ? labels.from : labels.to}</Text>
        <AvatarStack people={people} max={3} size={26} />
        <Text numberOfLines={1} style={{ color: C.ink, fontSize: 11, flexShrink: 1 }}>{who}</Text>
      </View>
      {writing ? <View style={{ flexDirection: "row", alignItems: "center", gap: 3, flexShrink: 0 }}><Hourglass size={11} /><Text style={{ color: C.wax, fontSize: 11, fontWeight: "700" }}>{g.due(short)}</Text></View>
        : <Text style={{ color: C.muted, fontSize: 10, flexShrink: 0 }}>{formatDate(cap.sealed_at, language)}</Text>}
    </View>
  </>;
}

import React from "react";
import { Text, View } from "react-native";
import { useLanguage } from "../../i18n";
import { type GroupCapsule } from "../../services/groupCapsules";
import { C, handwriting, sans, serif } from "../../theme";
import { formatDate } from "../capsule/model";
import { Countdown } from "../../components/Countdown";
import { AvatarStack } from "./parts";
import { pickName, useTogetherText } from "./strings";

/** The inside of a Home card for a group capsule: the same layout as a 1→1 card, with the name,
 *  a 集體 tag and stacked pictures. While writing, the headline counts down to when writing closes. */
export function GroupCardBody({ g: cap, side, me, writing, vessel, headline, labels }: {
  g: GroupCapsule; side: "inbox" | "sent"; me: string; writing: boolean; vessel: React.ReactNode; headline: React.ReactNode;
  labels: { from: string; to: string };
}) {
  const { language } = useLanguage();
  const g = useTogetherText();
  const name = (n: string) => pickName(n, language);
  const others = cap.writers.filter(w => w.id !== me);
  // Inbox: from the writers. Sent: to one friend, or to everyone who writes.
  const people = side === "inbox" ? others : cap.recipient ? [cap.recipient] : cap.writers;
  const who = side === "inbox" ? g.andMore(name(others[0]?.name ?? ""), others.length - 1) : cap.recipient ? name(cap.recipient.name) : g.all;
  return <>
    <View style={{ height: 26, flexDirection: "row", gap: 8, alignItems: "center", maxWidth: "100%" }}>
      <View style={{ borderRadius: 999, borderWidth: 1, borderColor: C.plum, paddingHorizontal: 8, paddingVertical: 1 }}><Text style={{ color: C.plum, fontFamily: sans, fontSize: 11, fontWeight: "700" }}>{g.drafting}</Text></View>
      <Text numberOfLines={1} style={{ color: C.plum, fontFamily: handwriting, fontSize: 16, flexShrink: 1 }}>{name(cap.name)}</Text>
    </View>
    {vessel}
    <View style={{ height: 110, alignItems: "center", justifyContent: "center", gap: 2 }}>
      {writing ? <>
        <Text style={{ color: C.ink, fontFamily: serif, fontSize: 14 }}>{g.closesIn}</Text>
        <Countdown until={cap.writes_until} small />
        <WhoIsLeft cap={cap} me={me} size={13} />
      </> : headline}
    </View>
    <View style={{ width: "100%", borderTopWidth: 1, borderColor: C.line, paddingTop: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
        <Text style={{ color: C.muted, fontSize: 11 }}>{side === "inbox" ? labels.from : labels.to}</Text>
        <AvatarStack people={people} max={3} size={26} />
        <Text numberOfLines={1} style={{ color: C.ink, fontSize: 11, flexShrink: 1 }}>{who}</Text>
      </View>
      {!writing && <Text style={{ color: C.muted, fontSize: 10, flexShrink: 0 }}>{formatDate(cap.sealed_at, language)}</Text>}
    </View>
  </>;
}

/** Who still has to write: black text with the number in blue. Shared by the card and the room. */
export function WhoIsLeft({ cap, me, size }: { cap: GroupCapsule; me: string; size: number }) {
  const g = useTogetherText();
  const mine = cap.writers.find(w => w.id === me);
  const left = cap.writers.filter(w => !w.wrote).length;
  const status = !left ? g.allDone : !mine ? g.leftOthers(left) : mine.wrote ? g.leftDone(left) : g.leftWithMe(left);
  return <Text numberOfLines={1} style={{ color: C.ink, fontFamily: sans, fontSize: size, marginTop: 6, textAlign: "center" }}>{status.split(/(\d+)/).map((p, n) => /^\d/.test(p) ? <Text key={n} style={{ color: C.blue, fontWeight: "700" }}>{p}</Text> : p)}</Text>;
}

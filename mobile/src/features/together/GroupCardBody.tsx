import React from "react";
import { Text, View } from "react-native";
import { ArtIcon } from "../../components/ArtIcon";
import { useLanguage } from "../../i18n";
import { type GroupCapsule } from "../../services/groupCapsules";
import { C, handwriting, sans, serif } from "../../theme";
import { formatDate } from "../capsule/model";
import { AvatarStack } from "./parts";
import { pickName, useTogetherText } from "./strings";

/** The inside of a Home card for a group capsule: the same layout as a 1→1 card, with the name,
 *  a 集體 tag and stacked pictures. While writing, the headline counts down to when writing closes. */
export function GroupCardBody({ g: cap, side, me, writing, now, vessel, headline, labels }: {
  g: GroupCapsule; side: "inbox" | "sent"; me: string; writing: boolean; now: number; vessel: React.ReactNode; headline: React.ReactNode;
  labels: { from: string; to: string; anywhere: string };
}) {
  const { language } = useLanguage();
  const g = useTogetherText();
  const name = (n: string) => pickName(n, language);
  const others = cap.writers.filter(w => w.id !== me);
  const mine = cap.writers.find(w => w.id === me);
  const left = cap.writers.filter(w => !w.wrote).length;
  // Inbox: from the writers. Sent: to one friend, or to everyone who writes.
  const people = side === "inbox" ? others : cap.recipient ? [cap.recipient] : cap.writers;
  const who = side === "inbox" ? g.andMore(name(others[0]?.name ?? ""), others.length - 1) : cap.recipient ? name(cap.recipient.name) : g.all;
  // Like a 1→1 card's 倒數 N 天打開: black words, big blue numbers, ticking down to when writing closes.
  const s = Math.max(0, Math.floor((new Date(cap.writes_until).getTime() - now) / 1000));
  const days = Math.floor(s / 86400), clock = [Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60].map(n => String(n).padStart(2, "0")).join(":");
  const status = !left ? g.allDone : !mine ? g.leftOthers(left) : mine.wrote ? g.leftDone(left) : g.leftWithMe(left);
  const big = { color: C.blue, fontFamily: serif, fontWeight: "700", fontVariant: ["tabular-nums"] } as const;
  return <>
    <View style={{ height: 26, flexDirection: "row", gap: 8, alignItems: "center", maxWidth: "100%" }}>
      <View style={{ borderRadius: 999, borderWidth: 1, borderColor: C.plum, paddingHorizontal: 8, paddingVertical: 1 }}><Text style={{ color: C.plum, fontFamily: sans, fontSize: 11, fontWeight: "700" }}>{g.drafting}</Text></View>
      <Text numberOfLines={1} style={{ color: C.plum, fontFamily: handwriting, fontSize: 16, flexShrink: 1 }}>{name(cap.name)}</Text>
    </View>
    {vessel}
    <View style={{ height: 96, alignItems: "center", justifyContent: "center", gap: 2 }}>
      {writing ? <>
        <Text numberOfLines={1} accessibilityRole="timer" style={{ fontFamily: serif, color: C.ink, fontSize: 18, lineHeight: 48 }}>
          {g.closesIn} {days > 0 && <><Text style={[big, { fontSize: 40 }]}>{days}</Text> {g.dayUnit} </>}<Text style={[big, { fontSize: 26 }]}>{clock}</Text>{g.closesEnd ? ` ${g.closesEnd}` : ""}
        </Text>
        <Text numberOfLines={1} style={{ color: C.ink, fontFamily: sans, fontSize: 13 }}>{status.split(/(\d+)/).map((p, n) => /^\d/.test(p) ? <Text key={n} style={{ color: C.blue, fontWeight: "700" }}>{p}</Text> : p)}</Text>
      </> : headline}
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, maxWidth: "100%", marginBottom: 12 }}><ArtIcon name="pin" size={18} color="#4A5466" /><Text numberOfLines={1} style={{ color: "#4A5466", fontFamily: serif, fontSize: 15 }}>{labels.anywhere}</Text></View>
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

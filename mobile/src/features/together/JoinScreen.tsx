import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { SealLoader } from "../../components/SealLoader";
import { Toast } from "../../components/Toast";
import { haptics } from "../../components/haptics";
import { useLanguage } from "../../i18n";
import { goBack } from "../../navigation";
import { GroupError, groups, type GroupPreview } from "../../services/groupCapsules";
import { C, sans, serif, shadows } from "../../theme";
import { useTogetherText, pickName } from "./strings";
import { Hourglass } from "./parts";
import { useMe } from "./TogetherScreen";

/** Opened from a shared link: who is inviting, for whom, and a button to join. */
export default function JoinScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { language } = useLanguage();
  const g = useTogetherText();
  const me = useMe();
  const [preview, setPreview] = useState<GroupPreview | null>(null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const name = (n: string) => pickName(n, language);
  useEffect(() => {
    if (!me || !code) return;
    groups.preview(code, me).then(setPreview).catch(e => setError(g.err[e instanceof GroupError ? e.code : "unknown"]));
  }, [code, me?.id]);
  const join = async () => {
    if (!me || !code || busy) return;
    setBusy(true);
    try { const id = await groups.join(code, me); void haptics.success(); router.replace({ pathname: "/together/[id]", params: { id } }); }
    catch (e) { setError(g.err[e instanceof GroupError ? e.code : "unknown"]); void haptics.warn(); }
    finally { setBusy(false); }
  };
  const short = (iso: string) => new Date(iso).toLocaleDateString(language === "zh" ? "zh-Hant" : "en", { month: "numeric", day: "numeric" });
  const writing = preview?.status === "writing";
  return <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}><View style={{ flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" }}>
    <View style={{ paddingHorizontal: 14, paddingTop: 8 }}><Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={g.back} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><ArtIcon name="close" color={C.ink} /></Pressable></View>
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 18 }}>
      {!preview && !error && <SealLoader />}
      {preview && <View style={{ width: "100%", maxWidth: 360, backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 24, gap: 14, alignItems: "center", ...shadows.card }}>
        <Avatar avatar={preview.organizer.avatar} size={64} />
        <Text style={{ fontFamily: sans, fontSize: 14, color: "#4A5466", textAlign: "center" }}>{g.joinTitle(name(preview.organizer.name))}</Text>
        <Text style={{ fontFamily: serif, fontSize: 24, color: C.ink, textAlign: "center" }}>{name(preview.name)}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>{preview.recipient && <Avatar avatar={preview.recipient.avatar} size={24} />}<Text style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{preview.recipient ? g.joinFor(name(preview.recipient.name)) : g.joinAll}</Text></View>
        <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{g.joinWriters(preview.writers)}</Text>
        {writing && <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Hourglass /><Text style={{ fontFamily: sans, color: C.wax, fontSize: 13, fontWeight: "700" }}>{g.due(short(preview.writes_until))}</Text></View>}
        {writing ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void join()} style={({ pressed }) => ({ alignSelf: "stretch", marginTop: 6, borderRadius: 999, backgroundColor: C.blue, padding: 15, alignItems: "center", opacity: pressed || busy ? .8 : 1 })}><Text style={{ color: C.white, fontFamily: sans, fontSize: 16 }}>{g.join}</Text></Pressable>
          : <Text style={{ fontFamily: sans, color: C.muted }}>{g.joinClosed}</Text>}
      </View>}
      <Toast message={error} />
    </View>
  </View></SafeAreaView>;
}

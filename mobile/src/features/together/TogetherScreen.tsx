import React, { useCallback, useRef, useState } from "react";
import { Animated, Image, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { PagerDots } from "../../components/PagerControls";
import { SealLoader } from "../../components/SealLoader";
import { Toast } from "../../components/Toast";
import { Vessel } from "../../components/Vessel";
import { haptics } from "../../components/haptics";
import { useLanguage } from "../../i18n";
import { goBack } from "../../navigation";
import { useAuth } from "../../services/auth";
import { useFriends } from "../../services/hooks";
import { canSeal, everyone, GroupError, groups, groupState, inInbox, joinLink, writerOf, wroteCount, type GroupCapsule, type GroupPerson, type GroupWriter, type WrittenPage } from "../../services/groupCapsules";
import { C, handwriting, sans, serif, shadows } from "../../theme";
import type { VesselKind } from "../../vesselArt";
import { formatDate } from "../capsule/model";
import { RitualHold } from "../capsule/RitualHold";
import { LetterVoice } from "../voice/LetterVoice";
import { Sheet, SheetOption } from "../create/CreateParts";
import { useTogetherText, pickName } from "./strings";
import { AvatarStack, ConfirmBox, WaxTick } from "./parts";
import { WhoIsLeft } from "./GroupCardBody";
import { Countdown } from "../../components/Countdown";
import { SealedLines } from "../capsule/SealedLines";
import { VESSELS } from "../shop/strings";

const card = { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, ...shadows.card } as const;

/** The signed-in person as group capsules see them. */
export function useMe(): GroupPerson | null {
  const { session, profile } = useAuth();
  return session ? { id: session.user.id, name: profile?.name ?? "", avatar: (profile?.avatar as Record<string, unknown>) ?? null } : null;
}

/** One group capsule: the writing room while people write, then the usual hold-to-open and one page per writer. */
export default function TogetherScreen() {
  const { id, invite } = useLocalSearchParams<{ id: string; invite?: string }>();
  const { language } = useLanguage();
  const g = useTogetherText();
  const me = useMe();
  const friends = useFriends(me?.id ?? "");
  const [cap, setCap] = useState<GroupCapsule | null>(null);
  const [pages, setPages] = useState<WrittenPage[] | null>(null);
  const [error, setError] = useState(""), [loadError, setLoadError] = useState("");
  const [confirm, setConfirm] = useState<null | "seal" | "leave" | "cancel" | { remove: GroupPerson }>(null);
  const [inviting, setInviting] = useState(invite === "1"), [picked, setPicked] = useState<string[]>([]), [copied, setCopied] = useState(false);
  const [page, setPage] = useState(0);
  const dot = useRef(new Animated.Value(0)).current;
  const name = (n: string) => pickName(n, language);
  const date = (iso: string | null, time = false) => formatDate(iso, language, time);
  const fail = (e: unknown) => { setError(g.err[e instanceof GroupError ? e.code : "unknown"]); void haptics.warn(); };

  const load = useCallback(async () => {
    if (!me || !id) return;
    try { setCap(await groups.get(id, me)); setLoadError(""); }
    catch (e) { setLoadError(g.err[e instanceof GroupError ? e.code : "unknown"]); }
  }, [id, me?.id, language]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const header = (title: string) => <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingTop: 8 }}>
    <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={g.back} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><ArtIcon name="back" color={C.plum} /></Pressable>
    <Text numberOfLines={1} style={{ flex: 1, textAlign: "center", fontFamily: serif, fontSize: 18, color: C.ink }}>{title}</Text>
    <View style={{ width: 44 }} />
  </View>;
  const shell = (title: string, body: React.ReactNode) => <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}><View style={{ flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" }}>{header(title)}{body}</View></SafeAreaView>;

  if (!me || (!cap && !loadError)) return shell("", <View style={{ flex: 1, justifyContent: "center" }}><SealLoader /></View>);
  if (!cap) return shell("", <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 8 }}><Text style={{ color: C.wax, fontFamily: sans }}>{loadError}</Text><Pressable onPress={() => void load()}><Text style={{ color: C.blue, padding: 12 }}>{g.retry}</Text></Pressable></View>);

  const title = name(cap.name);
  const toWhom = everyone(cap) ? g.toAll : g.toOne(name(cap.recipient!.name));
  const notWritten = cap.writers.filter(w => !w.wrote);

  if (cap.status === "cancelled") return shell(title, <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, opacity: .7 }}><Vessel kind={cap.vessel as VesselKind} size={120} /><Text style={{ fontFamily: serif, fontSize: 18, color: C.muted }}>{g.cancelled}</Text></View>);

  // ---------- Opened: one page per writer ----------
  if (pages) {
    const p = pages[Math.min(page, pages.length - 1)];
    const who = cap.writers.find(w => w.id === p?.writer);
    const openers = cap.writers.filter(w => w.opened_at);
    const go = (n: number) => { setPage(n); dot.setValue(n); void haptics.page(); };
    return shell(g.page(page + 1, pages.length), <ScrollView contentContainerStyle={{ padding: 22, gap: 14 }}>
      {p && <View style={[card, { backgroundColor: "#FFFDF7", gap: 14, minHeight: 300 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Avatar avatar={who?.avatar} size={36} /><Text style={{ fontFamily: handwriting, fontSize: 19, color: C.plum }}>{who ? name(who.name) : ""}</Text></View>
        {!!p.message && <Text style={{ fontFamily: serif, fontSize: 18, lineHeight: 30, color: C.ink }}>{p.message}</Text>}
        {!!p.drawing && <Image source={{ uri: p.drawing }} style={{ width: "100%", aspectRatio: 1.4 }} resizeMode="contain" />}
        {!!p.photo && <Image source={{ uri: p.photo }} style={{ width: "100%", height: 220, borderRadius: 8 }} resizeMode="cover" />}
        {p.voice_path && p.voice_ms !== null && <LetterVoice key={p.writer} capsuleId={cap.id} content={{ voice_path: p.voice_path, voice_ms: p.voice_ms }} name={who ? name(who.name) : ""} self={false} />}
      </View>}
      <PagerDots count={pages.length} index={page} position={dot} onSelect={go} label={n => g.page(n, pages.length)} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable disabled={page === 0} onPress={() => go(page - 1)} accessibilityRole="button" style={{ flex: 1, borderRadius: 999, borderWidth: 1.5, borderColor: C.blue, padding: 12, alignItems: "center", opacity: page === 0 ? .4 : 1 }}><Text style={{ color: C.blue, fontFamily: sans }}>{g.prev}</Text></Pressable>
        <Pressable disabled={page >= pages.length - 1} onPress={() => go(page + 1)} accessibilityRole="button" style={{ flex: 1, borderRadius: 999, backgroundColor: C.blue, padding: 12, alignItems: "center", opacity: page >= pages.length - 1 ? .4 : 1 }}><Text style={{ color: C.white, fontFamily: sans }}>{g.next}</Text></Pressable>
      </View>
      {everyone(cap) && !!openers.length && <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}><Text style={{ color: C.muted, fontFamily: sans, fontSize: 12 }}>{g.openedBy}</Text><AvatarStack people={openers} max={6} size={26} /></View>}
    </ScrollView>);
  }

  // ---------- Writing, then sealed: the same page as a 1→1 capsule (vessel, countdown, timeline, sealed letter) ----------
  const writingNow = cap.status === "writing";
  const iWrote = !!writerOf(cap, me.id)?.wrote, organizer = cap.organizer === me.id;
  const mine = inInbox(cap, me.id);
  const state = groupState(cap, mine ? "inbox" : "sent");
  const open = async () => { try { const r = await groups.open(cap.id, me); setCap(r.group); setPages(r.pages); setPage(0); dot.setValue(0); void haptics.success(); } catch (e) { fail(e); } };
  const friendList = (friends.data ?? []).map((f: any) => ({ id: f.friend_id as string, name: f.profiles?.name ?? "", avatar: f.profiles?.avatar ?? null }))
    .filter(f => !writerOf(cap, f.id) && f.id !== cap.recipient?.id);
  const done = async (fn: () => Promise<unknown>, after?: () => void) => { setConfirm(null); try { await fn(); setError(""); after ? after() : await load(); } catch (e) { fail(e); } };
  const link = joinLink(cap.invite_code);
  const copyLink = async () => { await Clipboard.setStringAsync(link); setCopied(true); void haptics.tick(); setTimeout(() => setCopied(false), 1600); };
  const share = async () => {
    const message = g.shareMsg(title, link);
    try {
      if (Platform.OS === "web") { const nav = (globalThis as any).navigator; if (nav?.share) await nav.share({ text: message }); else await copyLink(); }
      else await Share.share({ message });
    } catch { /* closed the share sheet */ }
  };
  const stages: { label: string; date: string; done: boolean; people?: GroupWriter[]; writers?: boolean }[] = [
    { label: g.tlWriting, date: g.tlWritingDate(date(cap.writes_until, true)), done: !writingNow, people: cap.writers, writers: true },
    { label: g.tlSealed, date: cap.sealed_at ? date(cap.sealed_at, true) : g.tlSealedAuto, done: !writingNow, people: writingNow ? undefined : cap.writers.filter(w => w.wrote) },
    { label: cap.recipient ? g.tlDelivered(name(cap.recipient.name)) : g.tlDeliveredAll, date: date(cap.open_at, true), done: !writingNow && Date.now() >= new Date(cap.open_at).getTime() },
    { label: cap.recipient ? g.tlOpened(name(cap.recipient.name)) : g.tlOpenedAll, date: cap.opened_at ? date(cap.opened_at, true) : g.tlAny, done: !!cap.opened_at, people: everyone(cap) ? cap.writers.filter(w => w.opened_at) : undefined },
  ];
  return shell(title, <>
    <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: 22, paddingTop: 4, paddingBottom: 40, gap: 14 }}>
      <View style={{ alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ borderRadius: 999, borderWidth: 1, borderColor: C.plum, paddingHorizontal: 8, paddingVertical: 1 }}><Text style={{ color: C.plum, fontFamily: sans, fontSize: 11, fontWeight: "700" }}>{g.drafting}</Text></View>
          <Text style={{ fontFamily: sans, color: C.ink, fontSize: 14 }}>{toWhom}</Text>
          {cap.recipient ? <Avatar avatar={cap.recipient.avatar} size={24} /> : <AvatarStack people={cap.writers} max={3} size={24} />}
        </View>
        <View style={{ width: 210, height: 210, alignItems: "center", justifyContent: "center" }}>
          {writingNow && <View style={{ position: "absolute", width: 196, height: 196, borderRadius: 98, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#CDB9C0" }} />}
          <Vessel kind={cap.vessel as VesselKind} size={writingNow ? 170 : 190} idle ready={state === "ready"} />
        </View>
        {writingNow ? <>
          <Text style={{ fontFamily: serif, fontSize: 16, color: C.ink, marginTop: 2 }}>{g.closesIn}</Text>
          <Countdown until={cap.writes_until} />
          <WhoIsLeft cap={cap} me={me.id} size={15} />
        </> : <>
          <Text style={{ fontFamily: serif, fontSize: 19, color: "#4A5466", marginTop: 2 }}>{(VESSELS as any)[cap.vessel]?.name[language] ?? cap.vessel}</Text>
          {state === "time" && <Countdown until={cap.open_at} />}
          {mine && (state === "ready" || state === "opened") && <View style={{ marginTop: 10 }}><RitualHold title={g.hold} onProgress={() => {}} onComplete={() => void open()} /></View>}
        </>}
      </View>
      {writingNow && <View style={{ gap: 10 }}>
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/create", params: { page: cap.id } })} style={({ pressed }) => ({ borderRadius: 999, backgroundColor: C.blue, padding: 15, alignItems: "center", opacity: pressed ? .85 : 1 })}>
          <Text style={{ color: C.white, fontFamily: sans, fontSize: 16 }}>{iWrote ? g.edit : g.write}</Text>
        </Pressable>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable accessibilityRole="button" onPress={() => { setPicked([]); setInviting(true); }} style={({ pressed }) => ({ flex: 1, borderRadius: 999, borderWidth: 1.5, borderColor: C.blue, padding: 14, alignItems: "center", opacity: pressed ? .8 : 1 })}><Text style={{ color: C.blue, fontFamily: sans, fontSize: 15 }}>{g.invite}</Text></Pressable>
          {canSeal(cap, me.id) && <Pressable accessibilityRole="button" onPress={() => { if (!wroteCount(cap)) { fail(new GroupError("no_pages")); return; } setConfirm("seal"); }} style={({ pressed }) => ({ flex: 1, borderRadius: 999, backgroundColor: C.wax, padding: 14, alignItems: "center", opacity: pressed ? .85 : 1 })}><Text style={{ color: C.white, fontFamily: sans, fontSize: 15 }}>{g.sealNow}</Text></Pressable>}
        </View>
      </View>}
      <Toast message={error} />
      <View style={{ paddingLeft: 8, marginTop: 6 }}>{stages.map((st, i) => <View key={i} style={{ flexDirection: "row", gap: 16, minHeight: 56, opacity: st.done || (i === 0 && writingNow) ? 1 : .7 }}>
        <View style={{ width: 1, backgroundColor: i === stages.length - 1 ? "transparent" : "#CDD5DF", marginLeft: 6, position: "absolute", top: 14, bottom: -4 }} />
        <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: st.done ? C.blue : "#CDD5DF", backgroundColor: st.done ? C.blue : C.white, marginTop: 3 }} />
        <View style={{ flex: 1, paddingBottom: 12 }}>
          <Text style={{ fontFamily: sans, color: C.ink, fontSize: 15 }}>{st.label}</Text>
          <Text style={{ color: C.muted, fontFamily: sans, fontSize: 13, marginTop: 3 }}>{st.date}</Text>
          {!!st.people?.length && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10 }}>{st.people.map(w => {
            const removable = st.writers && writingNow && organizer && w.id !== me.id;
            const faded = st.writers && writingNow && !w.wrote;
            return <Pressable key={w.id} disabled={!removable} onLongPress={() => setConfirm({ remove: w })} delayLongPress={450}
              accessibilityRole={removable ? "button" : undefined} accessibilityHint={removable ? g.remove(name(w.name)) : undefined} accessibilityLabel={`${name(w.name)}${w.wrote && st.writers ? " ✓" : ""}`}
              style={{ width: 50, alignItems: "center", gap: 4 }}>
              <View style={{ opacity: faded ? .45 : 1 }}><Avatar avatar={w.avatar} size={40} /></View>
              {st.writers && w.wrote && <View style={{ position: "absolute", top: 24, right: 0 }}><WaxTick size={20} /></View>}
              {st.writers && cap.organizer === w.id && <View style={{ position: "absolute", top: -7, backgroundColor: C.cream, borderRadius: 999, paddingHorizontal: 5 }}><Text style={{ fontFamily: sans, fontSize: 9, color: C.plum }}>{g.organizer}</Text></View>}
              <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 11, color: faded ? C.muted : C.ink, maxWidth: 50 }}>{w.id === me.id ? (language === "zh" ? "我" : "Me") : name(w.name)}</Text>
            </Pressable>;
          })}</View>}
        </View>
      </View>)}</View>
      <View style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "#CDD5DF", borderRadius: 12, paddingHorizontal: 22, paddingVertical: 20, gap: 7, backgroundColor: "rgba(255,255,255,.25)" }}>
        <SealedLines />
        <Text style={{ color: C.muted, fontFamily: sans, fontSize: 13, textAlign: "center", lineHeight: 21, marginTop: 12 }}>{writingNow ? g.privateNote : g.sealedNote}</Text>
      </View>
      {writingNow && <Pressable accessibilityRole="button" onPress={() => setConfirm(organizer ? "cancel" : "leave")} style={{ alignSelf: "center", padding: 8 }}><Text style={{ color: C.muted, fontFamily: sans, fontSize: 13, textDecorationLine: "underline" }}>{organizer ? g.cancelCapsule : g.leave}</Text></Pressable>}
    </ScrollView>

    <ConfirmBox open={confirm === "seal"} title={g.confirmTitle} body={g.confirmBody(notWritten.length)} people={notWritten} cancel={g.cancel} action={g.seal}
      onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); router.push({ pathname: "/create", params: { seal: cap.id } }); }} />
    <ConfirmBox open={confirm === "leave"} title={g.leaveTitle} body={g.leaveBody} cancel={g.keep} action={g.confirm} onCancel={() => setConfirm(null)} onConfirm={() => void done(() => groups.leave(cap.id, me), () => router.replace({ pathname: "/capsules", params: { tab: "sent" } }))} />
    <ConfirmBox open={confirm === "cancel"} title={g.cancelTitle} body={g.cancelBody} cancel={g.keep} action={g.confirm} onCancel={() => setConfirm(null)} onConfirm={() => void done(() => groups.cancel(cap.id, me), () => router.replace({ pathname: "/capsules", params: { tab: "sent" } }))} />
    <ConfirmBox open={typeof confirm === "object" && !!confirm} title={typeof confirm === "object" && confirm ? g.removeTitle(name(confirm.remove.name)) : ""} body={g.removeBody} people={typeof confirm === "object" && confirm ? [confirm.remove] : undefined} cancel={g.keep} action={g.confirm}
      onCancel={() => setConfirm(null)} onConfirm={() => { if (typeof confirm === "object" && confirm) void done(() => groups.remove(cap.id, me, confirm.remove.id)); }} />

    <Sheet open={inviting && writingNow} title={g.inviteTitle} onClose={() => setInviting(false)}>
      <View style={{ alignItems: "center", gap: 8, paddingVertical: 10 }}>
        {/* A short code can be read out; the live backend's long token only travels in the link. */}
        {cap.invite_code.length <= 8 && <>
          <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted, letterSpacing: .8 }}>{g.inviteCode}</Text>
          <Text selectable style={{ fontFamily: serif, fontSize: 30, letterSpacing: 6, color: C.ink }}>{cap.invite_code}</Text>
        </>}
        <Pressable accessibilityRole="button" onPress={() => void share()} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, backgroundColor: C.blue, paddingVertical: 12, paddingHorizontal: 26, opacity: pressed ? .85 : 1 })}><ArtIcon name="share" size={18} color={C.white} /><Text style={{ color: C.white, fontFamily: sans, fontSize: 15 }}>{g.share}</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => void copyLink()} style={{ padding: 6 }}><Text style={{ color: C.blue, fontFamily: sans }}>{copied ? g.copied : g.copy}</Text></Pressable>
      </View>
      {friendList.map(f => { const on = picked.includes(f.id); return <SheetOption key={f.id} selected={on} icon={<View pointerEvents="none"><Avatar avatar={f.avatar} size={44} /></View>} title={f.name} onPress={() => { setPicked(on ? picked.filter(x => x !== f.id) : [...picked, f.id]); void haptics.tick(); }} />; })}
      {!!picked.length && <Pressable accessibilityRole="button" onPress={() => { setInviting(false); void done(() => groups.invite(cap.id, me, friendList.filter(f => picked.includes(f.id)))); }} style={{ marginTop: 8, borderRadius: 999, backgroundColor: C.blue, padding: 14, alignItems: "center" }}><Text style={{ color: C.white, fontFamily: sans, fontSize: 15 }}>{g.add} · {picked.length}</Text></Pressable>}
    </Sheet>
  </>);
}

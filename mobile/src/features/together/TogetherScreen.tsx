import React, { useCallback, useRef, useState } from "react";
import { Animated, Image, Pressable, ScrollView, Text, View } from "react-native";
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
import { canSeal, everyone, GroupError, groups, groupState, joinLink, writerOf, wroteCount, type GroupCapsule, type GroupPerson, type WrittenPage } from "../../services/groupCapsules";
import { C, handwriting, sans, serif, shadows } from "../../theme";
import type { VesselKind } from "../../vesselArt";
import { formatDate } from "../capsule/model";
import { RitualHold } from "../capsule/RitualHold";
import { LetterVoice } from "../voice/LetterVoice";
import { Sheet, SheetOption } from "../create/CreateParts";
import { useTogetherText, pickName } from "./strings";
import { AvatarStack, ConfirmBox, Hourglass, WaxTick } from "./parts";

const card = { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, ...shadows.card } as const;

/** The signed-in person as group capsules see them. */
export function useMe(): GroupPerson | null {
  const { session, profile } = useAuth();
  return session ? { id: session.user.id, name: profile?.name ?? "", avatar: (profile?.avatar as Record<string, unknown>) ?? null } : null;
}

/** One group capsule: the writing room while people write, then the usual hold-to-open and one page per writer. */
export default function TogetherScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { language } = useLanguage();
  const g = useTogetherText();
  const me = useMe();
  const friends = useFriends(me?.id ?? "");
  const [cap, setCap] = useState<GroupCapsule | null>(null);
  const [pages, setPages] = useState<WrittenPage[] | null>(null);
  const [error, setError] = useState(""), [loadError, setLoadError] = useState("");
  const [confirm, setConfirm] = useState<null | "seal" | "leave" | "cancel" | { remove: GroupPerson }>(null);
  const [inviting, setInviting] = useState(false), [picked, setPicked] = useState<string[]>([]), [copied, setCopied] = useState(false);
  const [page, setPage] = useState(0);
  const dot = useRef(new Animated.Value(0)).current;
  const name = (n: string) => pickName(n, language);
  const date = (iso: string | null) => formatDate(iso, language);
  const short = (iso: string) => new Date(iso).toLocaleDateString(language === "zh" ? "zh-Hant" : "en", { month: "numeric", day: "numeric" });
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

  // ---------- Sealed: countdown, then hold to open ----------
  if (cap.status === "sealed") {
    const mine = cap.recipient?.id === me.id || (everyone(cap) && !!writerOf(cap, me.id));
    const state = groupState(cap, mine ? "inbox" : "sent");
    const open = async () => { try { const r = await groups.open(cap.id, me); setCap(r.group); setPages(r.pages); setPage(0); dot.setValue(0); void haptics.success(); } catch (e) { fail(e); } };
    return shell(title, <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
      <Vessel kind={cap.vessel as VesselKind} size={170} idle ready={state === "ready"} />
      <Text style={{ fontFamily: serif, fontSize: 21, color: C.ink, textAlign: "center" }}>{state === "ready" || state === "opened" ? g.ready : g.waitFor(date(cap.open_at))}</Text>
      <AvatarStack people={cap.writers} max={6} size={32} />
      {mine && (state === "ready" || state === "opened") ? <RitualHold title={g.hold} onProgress={() => {}} onComplete={() => void open()} /> : <Text style={{ color: C.muted, fontFamily: sans }}>{toWhom}</Text>}
      <Toast message={error} />
    </View>);
  }

  // ---------- Writing: the room ----------
  const iWrote = !!writerOf(cap, me.id)?.wrote, organizer = cap.organizer === me.id;
  const friendList = (friends.data ?? []).map((f: any) => ({ id: f.friend_id as string, name: f.profiles?.name ?? "", avatar: f.profiles?.avatar ?? null }))
    .filter(f => !writerOf(cap, f.id) && f.id !== cap.recipient?.id);
  const done = async (fn: () => Promise<unknown>, after?: () => void) => { setConfirm(null); try { await fn(); setError(""); after ? after() : await load(); } catch (e) { fail(e); } };
  const copyLink = async () => { await Clipboard.setStringAsync(joinLink(cap.invite_code)); setCopied(true); void haptics.tick(); setTimeout(() => setCopied(false), 1600); };
  return shell(g.together, <>
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 30 }}>
      <View style={[card, { flexDirection: "row", gap: 14, alignItems: "center" }]}>
        <Vessel kind={cap.vessel as VesselKind} size={86} idle />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontFamily: serif, fontSize: 20, color: C.ink }}>{title}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Text style={{ fontFamily: sans, color: "#4A5466", fontSize: 13 }}>{toWhom}</Text>{cap.recipient && <Avatar avatar={cap.recipient.avatar} size={22} />}</View>
          <Text style={{ fontFamily: sans, color: C.muted, fontSize: 12.5 }}>{g.opens(date(cap.open_at))} · {g.anywhere}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Hourglass /><Text style={{ fontFamily: sans, color: C.wax, fontSize: 13, fontWeight: "700" }}>{g.due(short(cap.writes_until))}</Text></View>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", padding: 12, borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: C.line, backgroundColor: C.white }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.glass, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 }}><ArtIcon name="lock" size={12} color={C.blue} /><Text style={{ fontFamily: sans, fontSize: 12, color: C.blue }}>{g.privateTag}</Text></View>
        <Text style={{ flex: 1, fontFamily: sans, fontSize: 13, lineHeight: 20, color: C.ink }}>{g.privateNote}</Text>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{g.progress(wroteCount(cap), cap.writers.length)}</Text>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: C.line, overflow: "hidden" }}><View style={{ width: `${100 * wroteCount(cap) / Math.max(1, cap.writers.length)}%`, height: 6, backgroundColor: C.wax, borderRadius: 3 }} /></View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 14 }}>
        {cap.writers.map(w => <Pressable key={w.id} disabled={!organizer || w.id === me.id} onLongPress={() => setConfirm({ remove: w })} delayLongPress={450}
          accessibilityRole={organizer && w.id !== me.id ? "button" : undefined} accessibilityHint={organizer && w.id !== me.id ? g.remove(name(w.name)) : undefined} accessibilityLabel={`${name(w.name)}${w.wrote ? " ✓" : ""}`}
          style={{ width: "25%", alignItems: "center", gap: 5 }}>
          <View style={{ opacity: w.wrote ? 1 : .45 }}><Avatar avatar={w.avatar} size={52} /></View>
          {w.wrote && <View style={{ position: "absolute", top: 32, right: "18%" }}><WaxTick size={24} /></View>}
          {cap.organizer === w.id && <View style={{ position: "absolute", top: -6, backgroundColor: C.cream, borderRadius: 999, paddingHorizontal: 6 }}><Text style={{ fontFamily: sans, fontSize: 10, color: C.plum }}>{g.organizer}</Text></View>}
          <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 12, color: w.wrote ? C.ink : C.muted, maxWidth: "90%" }}>{w.id === me.id ? (language === "zh" ? "我" : "Me") : name(w.name)}</Text>
        </Pressable>)}
      </View>
      <Toast message={error} />
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/create", params: { page: cap.id } })} style={({ pressed }) => ({ borderRadius: 999, backgroundColor: C.blue, padding: 15, alignItems: "center", opacity: pressed ? .85 : 1 })}>
        <Text style={{ color: C.white, fontFamily: sans, fontSize: 16 }}>{iWrote ? g.edit : g.write}</Text>
      </Pressable>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable accessibilityRole="button" onPress={() => { setPicked([]); setInviting(true); }} style={({ pressed }) => ({ flex: 1, borderRadius: 999, borderWidth: 1.5, borderColor: C.blue, padding: 14, alignItems: "center", opacity: pressed ? .8 : 1 })}><Text style={{ color: C.blue, fontFamily: sans, fontSize: 15 }}>{g.invite}</Text></Pressable>
        {canSeal(cap, me.id) && <Pressable accessibilityRole="button" onPress={() => { if (!wroteCount(cap)) { fail(new GroupError("no_pages")); return; } setConfirm("seal"); }} style={({ pressed }) => ({ flex: 1, borderRadius: 999, backgroundColor: C.wax, padding: 14, alignItems: "center", opacity: pressed ? .85 : 1 })}><Text style={{ color: C.white, fontFamily: sans, fontSize: 15 }}>{g.sealNow}</Text></Pressable>}
      </View>
      <Pressable accessibilityRole="button" onPress={() => setConfirm(organizer ? "cancel" : "leave")} style={{ alignSelf: "center", padding: 8 }}><Text style={{ color: C.muted, fontFamily: sans, fontSize: 13, textDecorationLine: "underline" }}>{organizer ? g.cancelCapsule : g.leave}</Text></Pressable>
    </ScrollView>

    <ConfirmBox open={confirm === "seal"} title={g.confirmTitle} body={g.confirmBody(notWritten.length)} people={notWritten} cancel={g.cancel} action={g.seal}
      onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); router.push({ pathname: "/create", params: { seal: cap.id } }); }} />
    <ConfirmBox open={confirm === "leave"} title={g.leaveTitle} body={g.leaveBody} cancel={g.keep} action={g.confirm} onCancel={() => setConfirm(null)} onConfirm={() => void done(() => groups.leave(cap.id, me), () => router.replace({ pathname: "/capsules", params: { tab: "sent" } }))} />
    <ConfirmBox open={confirm === "cancel"} title={g.cancelTitle} body={g.cancelBody} cancel={g.keep} action={g.confirm} onCancel={() => setConfirm(null)} onConfirm={() => void done(() => groups.cancel(cap.id, me), () => router.replace({ pathname: "/capsules", params: { tab: "sent" } }))} />
    <ConfirmBox open={typeof confirm === "object" && !!confirm} title={typeof confirm === "object" && confirm ? g.removeTitle(name(confirm.remove.name)) : ""} body={g.removeBody} people={typeof confirm === "object" && confirm ? [confirm.remove] : undefined} cancel={g.keep} action={g.confirm}
      onCancel={() => setConfirm(null)} onConfirm={() => { if (typeof confirm === "object" && confirm) void done(() => groups.remove(cap.id, me, confirm.remove.id)); }} />

    <Sheet open={inviting} title={g.inviteTitle} onClose={() => setInviting(false)}>
      <View style={{ alignItems: "center", gap: 6, paddingVertical: 10 }}>
        <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted, letterSpacing: .8 }}>{g.inviteCode}</Text>
        <Text selectable style={{ fontFamily: serif, fontSize: 30, letterSpacing: 6, color: C.ink }}>{cap.invite_code}</Text>
        <Pressable accessibilityRole="button" onPress={() => void copyLink()} style={{ flexDirection: "row", alignItems: "center", gap: 6, padding: 8 }}><ArtIcon name="share" size={18} color={C.blue} /><Text style={{ color: C.blue, fontFamily: sans }}>{copied ? g.copied : g.copy}</Text></Pressable>
      </View>
      {friendList.map(f => { const on = picked.includes(f.id); return <SheetOption key={f.id} selected={on} icon={<View pointerEvents="none"><Avatar avatar={f.avatar} size={44} /></View>} title={f.name} onPress={() => { setPicked(on ? picked.filter(x => x !== f.id) : [...picked, f.id]); void haptics.tick(); }} />; })}
      {!friends.loading && !friendList.length && <Text style={{ color: C.muted, fontFamily: sans, fontSize: 13, textAlign: "center", padding: 8 }}>{g.noMoreFriends}</Text>}
      {!!picked.length && <Pressable accessibilityRole="button" onPress={() => { setInviting(false); void done(() => groups.invite(cap.id, me, friendList.filter(f => picked.includes(f.id)))); }} style={{ marginTop: 8, borderRadius: 999, backgroundColor: C.blue, padding: 14, alignItems: "center" }}><Text style={{ color: C.white, fontFamily: sans, fontSize: 15 }}>{g.add} · {picked.length}</Text></Pressable>}
    </Sheet>
  </>);
}

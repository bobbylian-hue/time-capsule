// A Waypost's sticker board (docs/design/demos/stickers.html, "Waypost sticker board"), replacing the capsule rack
// when stickers are on. Everyone who passes can see it. You keep one sticker per Waypost: placing again replaces yours.
// Pick a sticker, drag it where you like, turn it with the handle, then Stick it. The server checks you're within reach.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, Text, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { Button } from "../../components/Screen";
import { haptics } from "../../components/haptics";
import type { RackAt } from "../../services/racks";
import { colours, held, StickerError, stickers, type Board, type Catalogue, type Colour, type Placement, type Wallet } from "../../services/stickers";
import { useReducedMotion } from "../../useReducedMotion";
import { C, sans, serif } from "../../theme";
import { BOX, Sticker } from "./Sticker";
import { useStickerText } from "./strings";

type Draft = { city: string; vessel: string; art: string; colour: Colour; x: number; y: number; rotation: number };
const SIZE = 74;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function ago(iso: string, zh: boolean) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return zh ? `${m} 分鐘前` : `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return zh ? `${h} 小時前` : `${h} h ago`;
  const d = Math.round(h / 24); return zh ? `${d} 天前` : `${d} ${d === 1 ? "day" : "days"} ago`;
}

export function StickerBoard({ waypost, at, language, onShop }: { waypost: string; at: () => RackAt; language: "zh" | "en"; onShop?: () => void }) {
  const s = useStickerText();
  const reduced = useReducedMotion();
  const [board, setBoard] = useState<Board | null>(null), [cat, setCat] = useState<Catalogue | null>(null), [wallet, setWallet] = useState<Wallet | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null), [picking, setPicking] = useState(false), [who, setWho] = useState<Placement | null>(null);
  const [busy, setBusy] = useState(false), [toast, setToast] = useState("");
  const [box, setBox] = useState({ w: 1, h: 1 });
  const stamp = useRef(new Animated.Value(1)).current;
  const fix = () => { const a = at(); return a ? { lat: a.lat, lng: a.lng, accuracy: a.accuracy ?? null } : null; };
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2200); };
  const fail = (e: unknown) => say(s.errors[e instanceof StickerError ? e.code : "unknown"] ?? s.errors.unknown);
  const load = useCallback(async () => {
    const f = fix(); if (!f) return;
    try { const [b, c, w] = await Promise.all([stickers.board(waypost, f), stickers.catalogue(), stickers.wallet()]); setBoard(b); setCat(c); setWallet(w); }
    catch (e) { fail(e); }
  }, [waypost]);
  useEffect(() => { void load(); }, [load]);

  const draftRef = useRef(draft); draftRef.current = draft;
  const boxRef = useRef(box); boxRef.current = box;
  const start = useRef({ x: 0, y: 0, rotation: 0 });
  // Drag the sticker anywhere on the board (kept away from the edges, as the server allows 0–100%).
  const move = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { const d = draftRef.current; if (d) start.current = { x: d.x, y: d.y, rotation: d.rotation }; },
    onPanResponderMove: (_, g) => setDraft((d) => d && { ...d, x: clamp(start.current.x + g.dx / boxRef.current.w * 100, 8, 92), y: clamp(start.current.y + g.dy / boxRef.current.h * 100, 8, 92) }),
    onPanResponderTerminationRequest: () => false,
  })).current;
  // Turn it with the corner handle: the angle from the sticker's centre to the finger.
  const turn = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { const d = draftRef.current; if (d) start.current = { x: d.x, y: d.y, rotation: d.rotation }; },
    onPanResponderMove: (_, g) => {
      const r = SIZE / 2 + 6; // the handle starts at the top-right corner, 45° from the centre
      const a = Math.atan2(-r * .7 + g.dy, r * .7 + g.dx) * 180 / Math.PI + 45;
      setDraft((d) => d && { ...d, rotation: clamp(Math.round(start.current.rotation + a), -180, 180) });
    },
    onPanResponderTerminationRequest: () => false,
  })).current;

  const stick = async () => {
    const d = draft, f = fix(); if (!d || !f) return;
    setBusy(true);
    try {
      await stickers.place(waypost, { city: d.city, vessel: d.vessel, colour: d.colour, x: Math.round(d.x * 10) / 10, y: Math.round(d.y * 10) / 10, rotation: d.rotation }, f);
      void haptics.success(); setDraft(null);
      const [b, w] = await Promise.all([stickers.board(waypost, f), stickers.wallet()]); setBoard(b); setWallet(w);
      say(language === "zh" ? "貼好了！路過的人都看得到" : "Stuck! Everyone who comes by can see it");
      if (!reduced) { stamp.setValue(1.6); Animated.timing(stamp, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start(); }
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  const mine = board?.placements.find((p) => p.is_mine);
  const shown = (board?.placements ?? []).filter((p) => !(draft && p.is_mine)).slice().reverse(); // oldest first, newest on top
  const spare: Draft[] = [];
  cat?.cities.forEach((c) => c.stickers.forEach((x) => colours(wallet, c.city_id, x.vessel_id).forEach((col) => {
    if (held(wallet, c.city_id, x.vessel_id, col) > 0) spare.push({ city: c.city_id, vessel: x.vessel_id, art: x.art_key, colour: col, x: 50, y: 48, rotation: -5 });
  })));

  return <View style={{ flex: 1 }}>
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 }}>
      <Text style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{language === "zh" ? "貼紙牆" : "Sticker board"}</Text>
      {board && <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{s.count(board.count)}</Text>}
    </View>
    {/* The board: a cork-coloured panel with four brass pins. */}
    <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ flex: 1, marginHorizontal: 14, marginBottom: draft ? 150 : 96, borderRadius: 18, backgroundColor: "#EBDDC3", borderWidth: 3, borderColor: C.wood, overflow: "hidden" }}>
      {[[8, 8], [null, 8], [8, null], [null, null]].map(([l, t], i) => <View key={i} style={{ position: "absolute", width: 12, height: 12, borderRadius: 6, backgroundColor: C.brass, borderWidth: 1.5, borderColor: "#9C7A3C",
        ...(l === null ? { right: 8 } : { left: l }), ...(t === null ? { bottom: 8 } : { top: t }) }} />)}
      {shown.map((p, i) => <Pressable key={`${p.placer.id}-${i}`} accessibilityRole="button" accessibilityLabel={p.is_mine ? s.you : p.placer.name} disabled={!!draft} onPress={() => setWho(p)}
        style={{ position: "absolute", left: p.x / 100 * box.w - SIZE / 2, top: p.y / 100 * box.h - SIZE / 2, transform: [{ rotate: `${p.rotation}deg` }] }}>
        <Animated.View style={{ transform: [{ scale: p.is_mine ? stamp : 1 }] }}><Sticker art={p.art_key} colour={p.colour} size={SIZE} /></Animated.View>
        <View style={{ position: "absolute", right: -4, bottom: -4, width: 24, height: 24, borderRadius: 12, overflow: "hidden", borderWidth: 2, borderColor: p.is_mine ? C.wax : C.white, backgroundColor: C.white }}>
          <Avatar avatar={p.placer.avatar as never} size={20} />
        </View>
      </Pressable>)}
      {draft && <View style={{ position: "absolute", left: draft.x / 100 * box.w - SIZE / 2, top: draft.y / 100 * box.h - SIZE / 2, transform: [{ rotate: `${draft.rotation}deg` }] }}>
        <View {...move.panHandlers} style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: C.blue, borderRadius: 8 }}><Sticker art={draft.art} colour={draft.colour} size={SIZE} /></View>
        <View {...turn.panHandlers} accessibilityLabel={s.dragHint} style={{ position: "absolute", right: -14, top: -14, width: 28, height: 28, borderRadius: 14, backgroundColor: C.blue, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: C.white, fontSize: 16, lineHeight: 18 }}>↻</Text></View>
      </View>}
      {draft && <Text style={{ position: "absolute", bottom: 8, alignSelf: "center", fontFamily: sans, fontSize: 12.5, color: C.ink, backgroundColor: "rgba(255,255,255,.85)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: "hidden" }}>{s.dragHint}</Text>}
    </View>
    <View style={{ position: "absolute", left: 16, right: 16, bottom: 20, gap: 8 }}>
      {draft ? <><Button title={s.stickIt} disabled={busy} onPress={() => void stick()} /><Button title={s.cancel} disabled={busy} onPress={() => setDraft(null)} /></>
        : <Button title={mine ? s.replace : s.stick} disabled={!board} onPress={() => { void haptics.tap(); setPicking(true); }} />}
    </View>
    {!!toast && <Text accessibilityRole="alert" style={{ position: "absolute", alignSelf: "center", top: 50, backgroundColor: C.ink, color: C.white, fontFamily: sans, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, overflow: "hidden" }}>{toast}</Text>}

    <Modal transparent visible={picking} animationType={reduced ? "fade" : "slide"} onRequestClose={() => setPicking(false)}>
      <Pressable style={{ flex: 1, backgroundColor: "#16263FAA", justifyContent: "flex-end" }} onPress={() => setPicking(false)}>
        <Pressable onPress={() => undefined} style={{ maxHeight: "80%", backgroundColor: C.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 }}>
          <Text style={{ fontFamily: serif, fontSize: 18, color: C.ink, textAlign: "center" }}>{s.pick}</Text>
          {mine && <Text style={{ fontFamily: sans, fontSize: 13.5, color: C.wax, textAlign: "center" }}>{language === "zh" ? "每個 Waypost 你只能貼一張，新的會蓋掉舊的" : "One sticker per Waypost: a new one replaces yours"}</Text>}
          {spare.length ? <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {spare.map((x) => <Pressable key={`${x.city}-${x.vessel}-${x.colour}`} accessibilityRole="button" onPress={() => { setPicking(false); setDraft(x); }}
              style={{ width: "30.5%", alignItems: "center", gap: 4, paddingVertical: 10, borderRadius: 14, backgroundColor: BOX[x.colour].bg, borderWidth: 1.5, borderColor: BOX[x.colour].line }}>
              <Sticker art={x.art} colour={x.colour} size={64} still />
              <Text style={{ fontFamily: serif, fontSize: 12, color: C.ink }}>{s.colour[x.colour]} ×{held(wallet, x.city, x.vessel, x.colour)}</Text>
            </Pressable>)}
          </ScrollView> : <View style={{ gap: 10 }}><Text style={{ fontFamily: sans, fontSize: 14, color: C.ink, textAlign: "center" }}>{s.noneToStick}</Text>
            {onShop && <Button title={s.toShop} onPress={() => { setPicking(false); onShop(); }} />}</View>}
        </Pressable>
      </Pressable>
    </Modal>

    <Modal transparent visible={!!who} animationType="fade" onRequestClose={() => setWho(null)}>
      <Pressable style={{ flex: 1, backgroundColor: "#16263FAA", justifyContent: "flex-end" }} onPress={() => setWho(null)}>
        {who && <View style={{ backgroundColor: C.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, alignItems: "center", gap: 12 }}>
          <Sticker art={who.art_key} colour={who.colour} size={130} />
          <View style={{ backgroundColor: BOX[who.colour].bg, borderColor: BOX[who.colour].line, borderWidth: 1.5, borderRadius: 6, paddingHorizontal: 8 }}><Text style={{ fontFamily: sans, fontSize: 13, color: C.ink }}>{s.colour[who.colour]}</Text></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Avatar avatar={who.placer.avatar as never} size={36} />
            <Text style={{ fontFamily: sans, fontSize: 14, color: C.ink }}>{s.placedBy(who.is_mine ? s.you : who.placer.name, ago(who.placed_at, language === "zh"))}</Text>
          </View>
        </View>}
      </Pressable>
    </Modal>
  </View>;
}

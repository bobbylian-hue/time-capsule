// A private hunt's pickup circle, as the organizer sets it: the player's figure standing in the middle of the
// hunt with the brass circle around it, and a slider underneath. The circle is how close a player must be to act
// on a quest pin or a fixed guide; the server checks the same number. The map stays at the normal map's pickup
// zoom, so a smaller circle visibly shrinks around the figure.
import React, { useMemo, useRef, useState } from "react";
import { PanResponder, Platform, Text, View } from "react-native";
import { figureFor } from "../../components/Figure";
import { haptics } from "../../components/haptics";
import { LiveMap } from "../journey/live/LiveMap";
import { mapHtml } from "../journey/live/mapHtml";
import { portraitUri } from "../journey/journeyModel";
import { assetUri, type LivePin } from "../journey/live/types";
import { MAP_PMTILES_URL } from "../../services/publicCapsule";
import { PICKUP_RADIUS, radiusAt } from "../../services/privateHunt";
import { hasSpot, huntArea, type QuestDraft } from "../../services/privateHuntOrganizer";
import { questPinFace } from "../quests/questArt";
import { C, radii, serif } from "../../theme";

const TAIPEI = { lat: 25.033263, lng: 121.564887 };
const THUMB = 26;
type Spot = { lat: number; lng: number };

/** Where the figure stands: the middle of the quests, else the fixed guide, else where the organizer is. */
export function pickupCentre(quests: QuestDraft[], guide: Spot | null, you: Spot | null): Spot {
  const placed = quests.filter(hasSpot).map((q) => ({ lat: q.location_lat!, lng: q.location_lng! }));
  if (placed.length) { const a = huntArea(placed); return { lat: a.lat, lng: a.lng }; }
  return guide ?? you ?? TAIPEI;
}

export function PickupCircle({ value, disabled, quests, guide, you, avatar, label, metres, onChange }: {
  value: number; disabled: boolean; quests: QuestDraft[]; guide: Spot | null; you: Spot | null;
  avatar: Record<string, unknown> | null | undefined; label: string; metres: (m: number) => string;
  onChange: (radius: number) => void;
}) {
  const centre = useMemo(() => pickupCentre(quests, guide, you), [quests, guide?.lat, guide?.lng, you?.lat, you?.lng]);
  // Built once on the hunt's centre, at the normal 100 m pickup zoom (rebuilding the page would reload the tiles).
  const html = useMemo(() => mapHtml({ pmtiles: MAP_PMTILES_URL, follow: false, center: centre }), []);
  const pins = useMemo<LivePin[]>(() => quests.filter(hasSpot).map((q) => ({
    id: q.id ?? `new-${q.ordinal}`, lat: q.location_lat!, lng: q.location_lng!, kind: "quest", vessel: "",
    quest: q.quest_type, ...questPinFace(q.quest_type, "brass", false, null),
  })), [quests]);
  const state = useMemo(() => ({
    you: centre, heading: null, reach: value, pins, youLabel: null,
    portrait: portraitUri(avatar), figure: assetUri(figureFor(avatar)),
  }), [centre, value, pins, avatar]);

  return <View style={{ gap: 6 }}>
    {/* The preview only shows; taps never reach it, so it can't be mistaken for the quest map. */}
    <View pointerEvents="none" style={{ height: 220, borderRadius: radii.md, overflow: "hidden", borderWidth: 1, borderColor: C.line }}>
      <LiveMap html={html} state={state} onSelect={() => {}} />
    </View>
    <RadiusSlider value={value} disabled={disabled} label={label} metres={metres} onChange={onChange} />
  </View>;
}

function RadiusSlider({ value, disabled, label, metres, onChange }: {
  value: number; disabled: boolean; label: string; metres: (m: number) => string; onChange: (radius: number) => void;
}) {
  const { min, max, step } = PICKUP_RADIUS;
  const [width, setWidth] = useState(0);
  const track = useRef<React.ComponentRef<typeof View>>(null);
  const left = useRef(0);
  const last = useRef(value);
  last.current = value;
  const move = (pageX: number) => {
    if (!width || disabled) return;
    const next = radiusAt((pageX - left.current - THUMB / 2) / (width - THUMB));
    if (next !== last.current) { last.current = next; void haptics.tick(); onChange(next); }
  };
  // The handlers are made once, so they reach the latest width and value through this ref.
  const moveRef = useRef(move);
  moveRef.current = move;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const x = e.nativeEvent.pageX;
      track.current?.measure((_x: number, _y: number, _w: number, _h: number, pageX: number) => { left.current = pageX; moveRef.current(x); });
    },
    onPanResponderMove: (e) => moveRef.current(e.nativeEvent.pageX),
  })).current;
  const at = ((value - min) / (max - min)) * Math.max(0, width - THUMB);
  const nudge = (by: number) => { if (!disabled) onChange(Math.max(min, Math.min(max, value + by))); };

  return <View style={{ flexDirection: "row", alignItems: "center", gap: 14, opacity: disabled ? 0.5 : 1 }}>
    <View ref={track} {...(disabled ? {} : pan.panHandlers)}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityState={{ disabled }}
      accessibilityValue={{ min, max, now: value, text: metres(value) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === "increment" ? step : -step)}
      style={[{ flex: 1, height: 40, justifyContent: "center" }, Platform.OS === "web" ? { touchAction: "none", cursor: disabled ? "default" : "pointer", userSelect: "none" } as object : null]}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.line, marginHorizontal: THUMB / 2 }} />
      <View style={{ position: "absolute", left: THUMB / 2, width: at, height: 6, borderRadius: 3, backgroundColor: C.blue }} />
      <View pointerEvents="none" style={{ position: "absolute", left: at, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: C.white, borderWidth: 2, borderColor: C.blue, shadowColor: C.ink, shadowOpacity: .2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 }} />
    </View>
    <Text style={{ minWidth: 64, textAlign: "right", fontFamily: serif, fontSize: 18, color: C.ink }}>{metres(value)}</Text>
  </View>;
}

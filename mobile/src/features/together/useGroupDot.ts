import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { GROUP_CAPSULES, groups, needsMe } from "../../services/groupCapsules";
import { useMe } from "./TogetherScreen";

/** Whether any group capsule is waiting on me, for the red dot on the dock's Capsules button. */
export function useGroupDot(): boolean {
  const me = useMe();
  const [dot, setDot] = useState(false);
  useFocusEffect(useCallback(() => {
    if (!GROUP_CAPSULES || !me) return;
    let alive = true;
    groups.list(me).then(list => { if (alive) setDot(list.some(g => needsMe(g, me.id))); }).catch(() => {});
    return () => { alive = false; };
  }, [me?.id]));
  return dot;
}

import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../i18n";
import { C } from "../theme";
import { SealLoader } from "./SealLoader";

// On the web the loading screen is part of public/index.html, so it shows before any of the app's code has arrived.
// It stays while something here still needs it, then fades away for good.
let holds = 0;
const splash = () => document.getElementById("splash");
function letGo() {
  setTimeout(() => {
    const el = splash();
    if (holds || !el) return;
    el.classList.add("done");
    setTimeout(() => el.remove(), 400);
  }, 50);
}

/** Keeps the loading screen up while mounted. Once it has gone, a later wait shows the small seal instead. */
export function LoadingScreen({ over = false }: { over?: boolean }) {
  const { t } = useLanguage();
  const [first] = useState(() => !!splash() && !splash()!.classList.contains("done"));
  useEffect(() => {
    if (!first) return;
    holds++;
    return () => { holds--; letGo(); };
  }, [first]);
  if (first || over) return null;
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.paper }}><SealLoader label={t("loading")} /></View>;
}
/** Screens that don't hold it (a shared link straight to another page) let it go as soon as they are drawn. */
export function useLoadingDone() { useEffect(letGo, []); }

import React, { useEffect } from "react";
import { router } from "expo-router";
import { GROUP_CAPSULES } from "../src/services/groupCapsules";
import { pendingJoin } from "../src/services/pendingJoin";
import { View } from "react-native";
import { useAuth } from "../src/services/auth";
import { useLanguage } from "../src/i18n";
import AuthScreen from "../src/features/auth/AuthScreen";
import ProfileScreen from "../src/features/profile/ProfileScreen";
import JourneyScreen from "../src/features/journey/JourneyScreen";
import { Screen, Body, Button } from "../src/components/Screen";
import { SealLoader } from "../src/components/SealLoader";
import { C } from "../src/theme";
export default function Index() {
  const a = useAuth(),
    { t } = useLanguage();
  // Back from Google sign-in after opening a group capsule invite: return to that invite.
  const ready = !a.loading && !!a.session && !a.recovery && !!a.profile;
  useEffect(() => {
    if (!GROUP_CAPSULES || !ready) return;
    let active = true;
    void pendingJoin().then(code => {
      if (active && code) router.replace({ pathname: "/together/join/[code]", params: { code } });
    });
    return () => { active = false; };
  }, [ready]);
  if (a.loading) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.paper }}><SealLoader label={t("loading")} /></View>;
  if (a.error)
    return (
      <Screen>
        <Body>{t("errGeneric")}</Body>
        <Button title={t("retry")} onPress={() => void a.refresh()} />
      </Screen>
    );
  if (!a.session || a.recovery) return <AuthScreen />;
  if (!a.profile) return <ProfileScreen />;
  // The app opens on Today's Hunt; time capsules pop up from the dock (docs/design/hunt-first-home.md).
  return <JourneyScreen />;
}

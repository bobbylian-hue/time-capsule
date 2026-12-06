import React, { useEffect } from "react";
import { Redirect, Slot, usePathname } from "expo-router";
import { SealLoader } from "../../src/components/SealLoader";
import AuthScreen from "../../src/features/auth/AuthScreen";
import ProfileScreen from "../../src/features/profile/ProfileScreen";
import { useAuth } from "../../src/services/auth";
import { GROUP_CAPSULES } from "../../src/services/groupCapsules";
import { forgetJoin, rememberJoin } from "../../src/services/pendingJoin";

function SignedInGroupRoutes() {
  const { loading, session, recovery, profile } = useAuth();
  const pathname = usePathname();
  const code = /^\/together\/join\/([a-zA-Z0-9]+)\/?$/.exec(pathname)?.[1];
  const ready = !loading && !!session && !recovery && !!profile;
  useEffect(() => {
    if (ready && code) void forgetJoin(code);
  }, [code, ready]);
  if (loading) return <SealLoader />;
  if (!session || recovery) return <AuthScreen beforeExternalAuth={code ? () => rememberJoin(code) : undefined} />;
  if (!profile) return <ProfileScreen />;
  return <Slot />;
}

export default function GroupLayout() {
  return GROUP_CAPSULES ? <SignedInGroupRoutes /> : <Redirect href="/" />;
}

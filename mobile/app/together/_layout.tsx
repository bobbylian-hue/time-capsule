import React from "react";
import { Redirect, Slot } from "expo-router";
import { SealLoader } from "../../src/components/SealLoader";
import AuthScreen from "../../src/features/auth/AuthScreen";
import ProfileScreen from "../../src/features/profile/ProfileScreen";
import { useAuth } from "../../src/services/auth";
import { GROUP_CAPSULES } from "../../src/services/groupCapsules";

function SignedInGroupRoutes() {
  const { loading, session, recovery, profile } = useAuth();
  if (loading) return <SealLoader />;
  if (!session || recovery) return <AuthScreen />;
  if (!profile) return <ProfileScreen />;
  return <Slot />;
}

export default function GroupLayout() {
  return GROUP_CAPSULES ? <SignedInGroupRoutes /> : <Redirect href="/" />;
}

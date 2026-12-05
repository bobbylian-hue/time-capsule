import { useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

// The capsule wake-up alarm was removed on 2026-12-05. Phones that set one still have daily
// local notifications scheduled, so cancel them once and forget the saved alarms.
// The alarm was the app's only scheduled notification. Remove this file and expo-notifications
// once old installs have had time to update.
const KEY = "tc.alarms";

export function RetireAlarms() {
  useEffect(() => {
    void (async () => {
      if ((await AsyncStorage.getItem(KEY)) === null) return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      await AsyncStorage.removeItem(KEY);
    })().catch(() => {});
  }, []);
  return null;
}

import AsyncStorage from "@react-native-async-storage/async-storage";

// A group capsule invite opened before signing in. Google sign-in leaves the page and comes back to "/",
// so the code is kept here and Home sends the person back to the invite once they're in.
const KEY = "tc.pendingGroupJoin";
export const rememberJoin = (code: string) => AsyncStorage.setItem(KEY, code);
export const pendingJoin = () => AsyncStorage.getItem(KEY).catch(() => null);
export async function forgetJoin(code: string) {
  if (await pendingJoin() === code) await AsyncStorage.removeItem(KEY).catch(() => {});
}

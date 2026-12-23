// Mandarin words read aloud with the device's own voice; nothing is downloaded or sent anywhere by the app.
import * as Speech from "expo-speech";

type Voice = { identifier: string; language: string; name?: string };
/** Apple's character voices exist in every language and sound robotic, so they only read when nothing else can. */
const NOVELTY = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
/** Taiwan's Mandarin first, then any other Mandarin; never Cantonese (zh-HK, yue). */
export function mandarinVoice<V extends Voice>(all: readonly V[]): V | null {
  const odd = (v: V) => NOVELTY.test(v.name ?? v.identifier);
  const voices = [...all.filter((v) => !odd(v)), ...all.filter(odd)];
  const tag = (v: V) => v.language.replace("_", "-").toLowerCase();
  return voices.find((v) => /^(zh-(hant-)?tw|cmn-(hant-)?tw)/.test(tag(v)))
    ?? voices.find((v) => /^(zh|cmn)/.test(tag(v)) && !/-(hk|mo)\b/.test(tag(v))) ?? null;
}
let voice: Voice | null = null;
/** Whether this device can speak Mandarin. Browsers load their voices late, so an empty list is asked again. */
export async function canSpeak(): Promise<boolean> {
  for (let i = 0; i < 6 && !voice; i++) {
    voice = mandarinVoice(await Speech.getAvailableVoicesAsync().catch(() => []));
    if (!voice) await new Promise((r) => setTimeout(r, 250));
  }
  return !!voice;
}
export function say(zh: string) {
  void Speech.stop();
  Speech.speak(zh, { language: "zh-TW", rate: .85, ...(voice ? { voice: voice.identifier } : {}) });
}
export const hush = () => { void Speech.stop(); };

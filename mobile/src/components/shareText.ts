// One way to send an invite: the phone's own share sheet, or on a computer the message copied to paste.
import { Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";

/** True when the message was copied, so the screen can say so. Closing the share sheet is not an error. */
export async function shareText(message: string, link: string): Promise<boolean> {
  try {
    if (Platform.OS !== "web") await Share.share({ message: `${message}\n${link}` });
    else if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text: message, url: link });
    else { await Clipboard.setStringAsync(`${message}\n${link}`); return true; }
  } catch { /* closed the share sheet */ }
  return false;
}

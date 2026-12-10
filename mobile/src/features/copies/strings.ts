import { UNLIMITED_SENDING_BACKEND } from "../../services/copies";
import { useLanguage } from "../../i18n";

// Copies on the Cabinet and after a catch. Since 2026-12-10 sending never uses a copy (#279):
// copies only count toward levelling up the city later.
const strings = {
  zh: {
    none: "×0 · 再抓到才能寄",
    count: (n: number | null) => n === null ? "∞" : `×${n}`,
    label: (n: number | null) => UNLIMITED_SENDING_BACKEND ? (n === null ? "" : `收集了 ${n} 份`) : (n === null ? "無限份數" : `還有 ${n} 份`),
    noCopies: "這個容器用完了，再抓到一個才能寄出。",
  },
  en: {
    none: "×0 · catch to send",
    count: (n: number | null) => n === null ? "∞" : `×${n}`,
    label: (n: number | null) => UNLIMITED_SENDING_BACKEND ? (n === null ? "" : `${n} ${n === 1 ? "copy" : "copies"} collected`) : (n === null ? "Unlimited copies" : `${n} ${n === 1 ? "copy" : "copies"} left`),
    noCopies: "No copies left. Catch another one to send it.",
  },
};
export type CopiesText = typeof strings.zh;
export function useCopiesText(): CopiesText {
  const { language } = useLanguage();
  return strings[language];
}

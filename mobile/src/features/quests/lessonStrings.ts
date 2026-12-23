import { useLanguage } from "../../i18n";

// The Mandarin questions in Today's Hunt, and what you know in Me.
export const lessonStrings = {
  zh: {
    hear: "再聽一次", sentence: "你的句子", check: "檢查", right: "答對了！", miss: "差一點", again: "再試一次", next: "下一題",
    know: "你學會的", topic: { language: "中文", food: "美食", city: "台北" }, words: (n: number) => `${n} 個詞`, play: "開始今日尋寶",
    streak: "連續天數", hunts: "今日尋寶", hearWord: (w: string) => `聽 ${w}`,
  },
  en: {
    hear: "Hear it again", sentence: "Your sentence", check: "Check", right: "That's it!", miss: "Not quite", again: "Try again", next: "Next",
    know: "What you know", topic: { language: "Mandarin", food: "Food", city: "Taipei" }, words: (n: number) => `${n} ${n === 1 ? "word" : "words"}`, play: "Play Today's Hunt",
    streak: "Day streak", hunts: "Daily hunts", hearWord: (w: string) => `Hear ${w}`,
  },
};
export const useLessonText = () => lessonStrings[useLanguage().language];

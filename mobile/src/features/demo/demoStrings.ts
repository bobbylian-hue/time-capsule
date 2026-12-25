import { useLanguage } from "../../i18n";

// The demo week (docs/design/weekly-walk.md): five short hunts at home, a walk on Saturday, then the race.
export const demoStrings = {
  zh: {
    days: ["一", "二", "三", "四", "五", "六"], day: (n: number, title: string) => `第 ${n} 天 · ${title}`, play: "開始今天的尋寶", jump: "跳到週六",
    words: (n: number) => `${n} 個詞`, wordsTitle: "你學會的詞", met: (n: number, all: number) => `週六路線 ${n} / ${all}`,
    km: (m: number) => `${(m / 1000).toFixed(1)} 公里`, goWalk: "出發", walk: "週六散步", done: (n: number) => `第 ${n} 天，完成`,
    next: (n: number, name: string) => `${n} · ${name}`, away: (m: number) => `${m} 公尺`, punch: "打孔", spin: "轉一轉", right: "答對了！", go: "下一站", finish: "看成績",
    fight: "台北101 的守關者來了，準備好了嗎？", start: "開始", home: "你在家學過這一題", chestSmall: "週六散步", chestTitle: "走完了！", tap: "打開寶箱", time: "時間", stops: "站", used: "用到的詞", coins: "金幣",
    race: "看重播", board: "一起走的人", you: "你", keeper: "守信人", again: "重新開始這一週", share: "分享", copied: "已複製", close: "關閉",
    shareText: (time: string) => `我用 ${time} 走完台北的週六散步，你也來試試？`, speed: "加速", switchTo: "EN",
  },
  en: {
    days: ["M", "T", "W", "T", "F", "S"], day: (n: number, title: string) => `Day ${n} · ${title}`, play: "Play today's hunt", jump: "Jump to Saturday",
    words: (n: number) => n === 1 ? "1 word" : `${n} words`, wordsTitle: "Words you know", met: (n: number, all: number) => `Saturday's route ${n} / ${all}`,
    km: (m: number) => `${(m / 1000).toFixed(1)} km`, goWalk: "Start walking", walk: "Saturday walk", done: (n: number) => `Day ${n}, done`,
    next: (n: number, name: string) => `${n} · ${name}`, away: (m: number) => `${m} m`, punch: "Punch", spin: "Spin", right: "Right!", go: "Next stop", finish: "See your result",
    fight: "The guardian of Taipei 101 is here. Ready?", start: "Start", home: "You learned this one at home", chestSmall: "SATURDAY WALK", chestTitle: "Walked it!", tap: "Open the chest", time: "Time", stops: "Stops", used: "Words used", coins: "Coins",
    race: "Watch the race", board: "Everyone who walked", you: "You", keeper: "The Letter Keeper", again: "Start the week again", share: "Share", copied: "Copied", close: "Close",
    shareText: (time: string) => `I finished Taipei's Saturday walk in ${time}. Can you beat it?`, speed: "Speed up", switchTo: "中",
  },
};
export const useDemoText = () => demoStrings[useLanguage().language];

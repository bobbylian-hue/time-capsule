import { THROW_GAP } from "./dodgeFightRules";

const gap = (level: number) => THROW_GAP[Math.min(3, level)].toFixed(2).replace(/0$/, "");

const cardStrings = {
  zh: {
    pick: "選一張卡",
    cards: {
      homing: { name: "追蹤球", effect: (lv: number) => lv >= 3 ? "每個球都先打菁英" : lv === 2 ? "打空的球會轉向任何一列的敵人" : "打空的球會轉向旁邊一列的敵人" },
      frequent: { name: "快投", effect: (lv: number) => `每 ${gap(lv)} 秒丟一個球` },
      hard: { name: "重擊", effect: (lv: number) => `每個球多 ${lv} 點傷害` },
      restore: { name: "回復", effect: (lv: number) => `之後每關開始時回復 ${lv} 條命` },
      shield: { name: "護身", effect: (lv: number) => `之後每關擋下最先 ${lv} 次攻擊` },
    },
  },
  en: {
    pick: "Pick a card",
    cards: {
      homing: { name: "Homing", effect: (lv: number) => lv >= 3 ? "Every ball goes to an elite first" : lv === 2 ? "A ball that would miss finds an enemy in any lane" : "A ball that would miss curves to the next lane" },
      frequent: { name: "Frequent Hit", effect: (lv: number) => `A throw every ${gap(lv)} s` },
      hard: { name: "Hard Hit", effect: (lv: number) => `+${lv} damage per ball` },
      restore: { name: "Restore", effect: (lv: number) => `+${lv} ${lv === 1 ? "life" : "lives"} at the start of each later stage` },
      shield: { name: "Shield", effect: (lv: number) => `Blocks the first ${lv === 1 ? "hit" : `${lv} hits`} of each later stage` },
    },
  },
} as const;
export default cardStrings;

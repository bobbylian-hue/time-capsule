import { useLanguage } from "../../i18n";
import type { GroupErrorCode } from "../../services/groupCapsules";

// Group capsules (一起寫), docs/design/group-capsules.md.
const strings = {
  zh: {
    // Create
    whoWrites: "誰來寫", newTitle: "一起寫新膠囊",
    onlyMe: "只有我", onlyMeSub: "一封信，由你來寫",
    together: "一起寫", togetherSub: "邀請朋友各寫一頁，封進同一顆膠囊",
    invited: (n: number) => n ? `邀請了 ${n} 位朋友` : "還沒邀請朋友",
    all: "所有人", allSub: "每個寫的人都會收到", groupOnly: "一起寫才有",
    name: "名稱", namePh: "例如：CES 2026、2025 畢業旅行", needName: "幫這顆膠囊取個名字",
    byLink: "連結邀請",
    writeBy: "寫信截止", d3: "3 天後", w1: "1 週後", w2: "2 週後",
    badDeadline: "寫信截止要在打開之前",
    start: "開始一起寫",
    myPage: "寫你的一頁",
    save: "儲存",
    started: (n: number) => n ? `已邀請 ${n} 位朋友` : "膠囊建好了，分享邀請碼吧",
    // Cards and room
    drafting: "集體",
    closesIn: "距離寫信截止",
    leftWithMe: (n: number) => `尚有 ${n} 人未寫，包括您`, leftDone: (n: number) => `您已完成，目前尚有 ${n} 人未寫`, leftOthers: (n: number) => `尚有 ${n} 人未寫`, allDone: "大功告成，大家都寫完了！",
    notMine: "你的那一頁還沒寫",
    progress: (a: number, b: number) => `${a} / ${b} 位寫好了`,
    due: (d: string) => `${d} 前寫好`,
    andMore: (n: string, k: number) => k ? `${n} 和另外 ${k} 位` : n,
    toAll: "給所有人", toOne: (n: string) => `給 ${n}`, everyone: "大家",
    opens: (d: string) => `${d} 打開`, anywhere: "不限地點",
    privateTag: "私密", privateNote: "大家寫的頁面，在打開之前誰都看不到，包括你。",
    write: "寫你的一頁", edit: "修改我的一頁",
    invite: "邀請", sealNow: "現在封存", organizer: "發起人",
    confirmTitle: "現在封存？",
    confirmBody: (n: number) => n ? `還有 ${n} 位還沒寫。封存後就不能再加入或修改。` : "封存後就不能再加入或修改。",
    cancel: "取消", seal: "封存",
    inviteTitle: "邀請朋友一起寫", inviteCode: "邀請碼", copy: "複製連結", copied: "已複製", add: "邀請",
    noMoreFriends: "朋友都已經在這裡了",
    more: "更多", leave: "離開這顆膠囊", cancelCapsule: "取消這顆膠囊", remove: (n: string) => `把 ${n} 移出`,
    leaveTitle: "離開？", leaveBody: "你寫的那一頁會被刪除。",
    cancelTitle: "取消這顆膠囊？", cancelBody: "大家寫的頁面都會被刪除。",
    removeTitle: (n: string) => `把 ${n} 移出？`, removeBody: "他寫的那一頁會被刪除。",
    confirm: "確定", keep: "保留",
    cancelled: "這顆膠囊已經取消了",
    // Join
    joinTitle: (n: string) => `${n} 邀請你一起寫`,
    joinFor: (n: string) => `寫給 ${n}`, joinAll: "寫給所有人",
    joinWriters: (n: number) => `已經有 ${n} 位一起寫`,
    join: "一起寫", joinClosed: "這顆膠囊已經封存了",
    goRoom: "進去看看",
    // Opening
    ready: "現在可以打開", hold: "長按打開", waitFor: (d: string) => `${d} 才能打開`,
    page: (a: number, b: number) => `第 ${a} / ${b} 頁`, prev: "上一頁", next: "下一頁", openedBy: "已打開",
    back: "返回", retry: "再試一次",
    err: {
      no_name: "幫這顆膠囊取個名字", bad_deadline: "寫信截止要在打開之前", not_friend: "只能邀請朋友",
      recipient: "這顆膠囊是寫給你的，打開那天再看吧", full: "最多 50 位一起寫", no_pages: "至少要有一頁才能封存",
      sealed: "這顆膠囊已經封存了", cancelled: "這顆膠囊已經取消了", locked: "還沒到打開的時間", empty_page: "這一頁還是空的", not_allowed: "你沒有權限這樣做", not_found: "找不到這顆膠囊",
      not_owned: "你還沒有這個容器", no_copies: "這個容器用完了", unknown: "出了點問題，再試一次",
    } satisfies Record<GroupErrorCode, string>,
  },
  en: {
    whoWrites: "Who writes", newTitle: "Write together",
    onlyMe: "Just me", onlyMeSub: "One letter, from you",
    together: "Together", togetherSub: "Friends each write a page, sealed in one capsule",
    invited: (n: number) => n ? `${n} friend${n === 1 ? "" : "s"} invited` : "No friends invited yet",
    all: "Everyone", allSub: "Everyone who writes gets it", groupOnly: "Together only",
    name: "Name", namePh: "For example: CES 2026, Grad trip 2025", needName: "Give this capsule a name",
    byLink: "Invite by link",
    writeBy: "Writing closes", d3: "In 3 days", w1: "In 1 week", w2: "In 2 weeks",
    badDeadline: "Writing has to close before it opens",
    start: "Start writing",
    myPage: "Write your page",
    save: "Save",
    started: (n: number) => n ? `${n} friend${n === 1 ? "" : "s"} invited` : "Capsule ready. Share the invite code",
    drafting: "Group",
    closesIn: "Writing closes in",
    leftWithMe: (n: number) => `${n} left, including you`, leftDone: (n: number) => `You're done, ${n} left`, leftOthers: (n: number) => `${n} haven't written yet`, allDone: "Good job, everyone is done!",
    notMine: "Your page isn't written yet",
    progress: (a: number, b: number) => `${a} of ${b} have written`,
    due: (d: string) => `Due ${d}`,
    andMore: (n: string, k: number) => k ? `${n} and ${k} more` : n,
    toAll: "To everyone", toOne: (n: string) => `To ${n}`, everyone: "everyone",
    opens: (d: string) => `Opens ${d}`, anywhere: "Anywhere",
    privateTag: "Private", privateNote: "Nobody can read the pages until it opens, not even you.",
    write: "Write your page", edit: "Edit my page",
    invite: "Invite", sealNow: "Seal now", organizer: "Organizer",
    confirmTitle: "Seal it now?",
    confirmBody: (n: number) => n ? `${n} haven't written yet. Once sealed, nobody can join or edit.` : "Once sealed, nobody can join or edit.",
    cancel: "Cancel", seal: "Seal",
    inviteTitle: "Invite friends to write", inviteCode: "Invite code", copy: "Copy link", copied: "Copied", add: "Invite",
    noMoreFriends: "All your friends are already here",
    more: "More", leave: "Leave this capsule", cancelCapsule: "Cancel this capsule", remove: (n: string) => `Remove ${n}`,
    leaveTitle: "Leave?", leaveBody: "Your page will be deleted.",
    cancelTitle: "Cancel this capsule?", cancelBody: "Everyone's pages will be deleted.",
    removeTitle: (n: string) => `Remove ${n}?`, removeBody: "Their page will be deleted.",
    confirm: "Yes", keep: "Keep",
    cancelled: "This capsule was cancelled",
    joinTitle: (n: string) => `${n} invites you to write`,
    joinFor: (n: string) => `For ${n}`, joinAll: "For everyone",
    joinWriters: (n: number) => `${n} writing so far`,
    join: "Write together", joinClosed: "This capsule is already sealed",
    goRoom: "Take a look",
    ready: "Ready to open", hold: "Hold to open", waitFor: (d: string) => `Opens on ${d}`,
    page: (a: number, b: number) => `Page ${a} of ${b}`, prev: "Back", next: "Next", openedBy: "Opened",
    back: "Back", retry: "Try again",
    err: {
      no_name: "Give this capsule a name", bad_deadline: "Writing has to close before it opens", not_friend: "You can only invite friends",
      recipient: "This capsule is for you. Wait until it opens", full: "Up to 50 people can write", no_pages: "It needs at least one page to seal",
      sealed: "This capsule is already sealed", cancelled: "This capsule was cancelled", locked: "It isn't time to open it yet", empty_page: "This page is still empty", not_allowed: "You can't do that", not_found: "Capsule not found",
      not_owned: "You don't have this vessel yet", no_copies: "No copies of this vessel left", unknown: "Something went wrong. Try again",
    } satisfies Record<GroupErrorCode, string>,
  },
};
export type TogetherText = (typeof strings)["zh"];
export function useTogetherText(): TogetherText {
  const { language } = useLanguage();
  return strings[language] as TogetherText;
}
/** Split "中文 · English" names: each language shows its own half. */
export const pickName = (name: string, language: "zh" | "en") => {
  const parts = name.split(" · ");
  return parts.length === 2 ? parts[language === "zh" ? 0 : 1]! : name;
};

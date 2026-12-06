# Group capsules (一起寫)

Status: live since 2026-12-06. Demo: [group-capsule.html](demos/group-capsule.html). Screens #273 (GC-U1, Claude), backend #272 (GC1, Codex, migration `20261205145102`). The backend's own contract is [docs/review/group-capsules-backend.md](../review/group-capsules-backend.md). The rules below are as shipped; the demo is older in places (it still shows 寫信中 and 我們每一個人).

## What it is

Today a capsule has one writer and one reader (1→1). A group capsule has several writers:

| Writers | Recipients | Example |
|---|---|---|
| many | one friend (n→1) | Leo's 30th: seven friends each write Leo a page |
| many | everyone who wrote (n→n) | Class of 2027: the class writes to itself, opened in ten years |

It is not a separate feature. It lives inside the normal Create flow and the normal Home card stack.

## The rules

1. **Create, step 1.** 寄給 has 未來的我, 所有人 / Everyone and each friend. 誰來寫 has 只有我 (today's 1→1) and 一起寫.
   - Choosing 所有人 switches Create to 一起寫. Switching from 只有我 to 一起寫 changes 未來的我 to 所有人.
   - With 一起寫, pick friends to invite (wax ticks) and/or share a link. The first tile in the friend grid is 連結邀請 / Invite by link, ticked by default, so it's clear that people who aren't on the app can be invited. When it's ticked, the share sheet (code, the phone's own Share button, Copy link) opens as soon as the capsule is started. Zero picked friends is fine; the link can fill it.
   - **Name is required** with 一起寫 (例如：CES 2026、2025 畢業旅行), up to 40 characters. It sits right under 寄給.
2. **Step 2** is the organizer's own page. It may be left empty and written later in the room.
3. **Step 3** is the vessel. The organizer must own it or it must be a starter, as with 1→1. The room reserves one finite copy and spends it when sealed.
4. **Step 4** sets the open time and the **writing deadline**: by default 1 hour after the capsule is started, or any day and time picked with the month calendar and an hour and minute stepper. The deadline is always before the open time. **The place is always 不限地點**, shown as a locked row. A group capsule never has a Trail.
5. The last button is **開始一起寫**. It creates the capsule in the writing state and opens the room.
6. **The room (一起寫).** Since 2026-12-06 it uses the 1→1 capsule page layout: the name as the title with the 集體 tag, the big vessel (dashed ring while writing), 距離寫信截止 over the full-size flip countdown and the who's-left line, then the buttons, a timeline (大家一起寫 → 已封存並寄出 → 送到…手上 → …打開) showing the writers' pictures at each step, and the blurred sealed letter. Earlier description: It shows the name, the recipient, the open date, the deadline in wax, a private note, progress (3 / 7 位寫好了) and every writer's picture. A writer who has written gets a wax-seal tick (the WaxSteps done drop). The organizer gets a 發起人 tag.
   - Buttons: 寫你的一頁 / 修改我的一頁, 邀請 (friends or the link code) and 現在封存.
   - **Nobody reads anyone else's page before opening, the organizer included.** The room shows only who has written.
   - Each writer can edit their own page until sealing.
7. **Joining.** An invited friend sees the capsule on Home as a writing card and can open the room. A link holder sees an invite screen (Kiki invites you to write for Ben) and joins. Joining by link does not make anyone a friend.
   - In n→1 the recipient can never be a writer and never sees the capsule or its room before it is sealed.
   - At most 50 writers.
8. **Leaving.** A writer can leave before sealing, which deletes their page. The organizer can remove a writer, and can cancel the capsule before sealing. The organizer cannot leave.
9. **Sealing.** Only the organizer seals, for n→1 and n→n, so nobody seals it by mistake before everyone has written. (Changed 2026-12-06; GC1 first let any n→n writer seal.)
   - The 現在封存？ confirmation explains that contributions will close and shows the pictures of anyone who still has a page to write.
   - Then comes the **same seal ceremony as 1→1**: drag the wax onto the letter, which is labelled with the capsule name, then 已封存.
   - At least one page must be written.
   - **At the deadline, writing closes.** The next access seals the capsule using the deadline as its seal time, or cancels it if nobody wrote.
10. **Home cards** use the existing card stack (every card is 470 px tall), with these additions:
    - The capsule name sits in the tags row in plum handwriting.
    - From and To show stacked profile pictures (+N), with "Mia and 6 more".
    - A plum **集體 / Group** tag sits before the name. There is no place row, since the place is always Anywhere.
    - **While writing** (shown to writers, under Sent): a dashed ring around the vessel; 距離寫信截止 / Writing closes in over a small brass flip countdown (the capsule page's, two thirds the size); then one line in black with the number in blue: 尚有 N 人未寫，包括您 / N left, including you; 您已完成，目前尚有 N 人未寫 / You're done, N left; or 大功告成，大家都寫完了！/ Good job, everyone is done! No sealed date while writing.
    - **After sealing**, it behaves like any capsule: n→1 is in the recipient's Inbox and in Sent for everyone who wrote a page; n→n is in Inbox and Sent for everyone who wrote a page. Invited friends who never wrote no longer see it.
    - **Red dot** (2026-12-06): on the card, the 寄件 tab and the dock's Capsules button when my page isn't written yet, or, for the organizer, when everyone has written and it's ready to seal. Sent puts writing capsules that need my action first, then other writing capsules. Within each writing tier the next deadline comes first. In both Sent and Inbox, sealed group and 1→1 capsules share one order, newest seal first.
    - **The blue glow is only for Inbox capsules ready to open.** It never appears in Sent or while writing.
11. **Opening** is the usual press-and-hold once the open time passes.
    - The letter has one page per contributor. Navigate with the page dots or the Previous and Next buttons.
    - **In n→n each writer opens it for themselves.** The pages show the pictures of who has opened it so far (已打開).
    - In n→1 opening works like 1→1, and the writers' Sent card shows it as opened.
12. Not in group capsules: predictions, Trails and one-place locks, hints and brand gift codes. Typed, handwritten, photo and voice pages work like a 1→1 letter.

## What the screens needed from the backend (GC1)

This was the brief for Codex; the shipped RPCs are in [the backend contract](../review/group-capsules-backend.md).

- **Create** a group capsule with: name, recipient (one friend id, or everyone), vessel, open time, deadline, invited friend ids and optionally the organizer's first page. Returns the capsule id and an invite code. Refuses: a recipient in the invite list, a non-friend invitee, a vessel the organizer can't send, a deadline not before the open time, a missing name, or more than 50 writers.
- **Room** for a writer: name, organizer, recipient (profile, or everyone), vessel, open time, deadline, status (writing, sealed or cancelled), invite code, every writer's profile with joined and wrote flags, whether I wrote, and whether I may seal. Never any page content.
- **Invite preview** by code, for a signed-in user who isn't a writer: name, organizer profile, recipient profile or everyone, writer count, deadline, still writing or not. **Join** by code. The n→1 recipient is refused.
- **Invite more friends**, for any writer.
- **Write or replace my page**, with the same fields and limits as a 1→1 letter (message, drawing, photo, voice). Read **my own page** back while writing, so I can edit it. No one reads anyone else's page.
- **Leave**, **remove a writer** (organizer) and **cancel** (organizer).
- **Seal** (organizer only). Uses one copy of the vessel and records the sealed time. Plus **automatic sealing at the deadline** (or cancelling when nobody wrote). This should work without a scheduled job if possible, for example sealed lazily when the deadline has passed.
- **Lists for Home**: my writing capsules (as a writer), and sealed group capsules in Inbox and Sent per the rules above, with the name, writers' profiles, progress counts and deadline. The current `capsules` reads (`recipient = me`, `sender = me`) must keep working for 1→1 and must not leak a writing group capsule to the n→1 recipient.
- **Open** after the open time by the server clock: returns every written page with its writer. n→1 records the opening as today. n→n records an opening per writer and returns who has opened it.
- **Sealed means sealed**: page content stays in a table clients can't read, as with `capsule_contents` today.
- Everything is checked on the server with row-level security. Existing 1→1 send, open, prediction, Trail and voice paths stay unchanged.

## Release

Shipped 2026-12-06 in this order: #268 (Trail), #273 screens with `GROUP_CAPSULES_BACKEND` off, #272 and migration `20261205145102`, hosted types, then the switch on in owner commit `15b513a` (follow-up `e6068c6`). Production acceptance covered n→1 and n→n end to end at 375 px in both languages.

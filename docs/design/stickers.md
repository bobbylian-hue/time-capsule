# Stickers (貼紙)

Status: draft for Roy to try. Demo: [stickers.html](demos/stickers.html). Art test: Codex draft PR #278 (three Taipei stickers, the pack and its tear-open motion). Nothing is built, and public capsules stay until Roy approves this plan.

Everything marked **New** doesn't exist in the app today. Everything else is named as it is in the app.

## Why

On 2026-12-05 Roy decided to remove public capsules, because moderating strangers' text is too hard. Stickers replace them: you still leave something at a Waypost for whoever comes by, but it has no text, so there's nothing to moderate.

The idea comes from kepigame's シールあつめ (play earns coins, coins buy packs, you stick what you get). We don't copy it: stickers use our own rarity colours, currency rules and screens. There's no market and no trading.

## The rules

1. **Stickers (New).** Each city has a series of about six stickers: things the city is known for, each with a face, drawn by Codex in our style (Taipei test in #278: bubble tea, pineapple cake, Pingxi sky lantern).
2. **Rarity: our game's colours, with sticker effects.** Grey, blue, yellow and orange, as for elites and loot boxes (Roy, 2026-12-06). The colour shows on the sticker's box and border (in the Shop odds, the opening, the tray and the collection). Each tier also has its own sticker effect, from Roy's reference, drawn in code:
   - Grey: the plain white die-cut edge.
   - Blue: glitter, a shine sweeping from left to right.
   - Yellow: puffy, a thicker edge, a raised highlight and a deeper shadow.
   - Orange (legend): a thick rainbow edge with a thin dark-brass outline, plus the glitter and sparkles (the reference's Jewel and Legend in one, because our system has one tier fewer).
   Orange is new to the code: its box colour `#FCEBDD`/`#C27030` is a proposal. Proposed odds per sticker: grey 85%, blue 12%, yellow 2.7%, orange 0.3%.
3. **Gold coins (金幣, New)**, a second currency next to wax balls (Roy, 2026-12-06).
   - Earned in play: Today's Hunt 40 (plus its wax balls), a Landmark win 60, a Corrupted Capsule restored 10 (plus its 3 copies), a Waypost spin 5 (plus its 10 wax balls). The amounts are proposals.
   - Spent only in the Shop (商店): sticker packs and sticker level ups. Coins never buy wax balls. Coins can't be bought with money for now.
   - The coin is drawn as a real gold coin in our style (milled edge, raised rim). The demo's is a code placeholder; Codex draws the real one.
4. **Sticker packs (貼紙包, New) in the Shop.** One pack per city, 100 coins, 3 stickers from that city's series. The Shop shows the city packs in a row you swipe, with the odds under them. The Shop's brand and numbered vessels stay as they are, and **vessels never come from packs** (Roy chose this): you still get them by restoring Corrupted Capsules, winning Landmarks and brand editions.
   - Opening uses Codex's pack (#278): one pack design for every city, with the city's first sticker in the window and the city name and ×3 on the label band. It sways while waiting; a tap shakes it, the top strip tears off, the pack opens and the three stickers come out in their rarity boxes, with NEW on stickers you didn't have.
5. **Sticker book (貼紙簿, New)**, a new page in the Cabinet (收藏櫃), next to the Capsule Album (膠囊圖鑑).
   - **My pages:** one page per city. Tap a sticker in the tray to stick it, then drag it anywhere, turn it with the handle, or peel it off with ×.
   - **Collection (圖鑑):** a numbered grid per city with outlines for stickers you haven't found, the city's progress (台北 4 / 6), and dots for the colours you own. Each box is the colour of the best copy you have.
6. **Level up (New).** 10 copies of one sticker in one colour, plus coins, make 1 copy of the next colour: grey → blue for 20 coins, blue → yellow for 50. Orange only comes from packs.
7. **Waypost sticker board (New, replaces the capsule rack).**
   - After a Waypost spin the doors open onto a wooden board instead of today's capsule rack.
   - Everyone's stickers sit where they were placed, tilted, with the placer's profile picture small at the corner.
   - **Stick a sticker here** is the wax-red button, where Leave a capsule here is today. Pick a sticker, drag and turn it on the board, then Stick it. It uses up that copy.
   - One sticker per player per Waypost. Sticking a new one replaces yours.
   - Tap someone's sticker to see who placed it and when. If they're a friend, you can open their sticker book.
8. **Stickers in a capsule (New).** Create step 2 (內容 / Letter) gets a **貼紙 / Stickers** button next to 文字, 錄音, 相片, 手寫 and 預言. Up to 5 stickers, stuck, dragged, turned and peeled as on a page. It works for a capsule to a friend or to future you, and for your own page of a group capsule (集體). Each one uses a copy. They're sealed with the capsule, so the recipient only sees them when it opens.
9. **Friends** can open your sticker book, read only. There's no selling to other people, no trading and no ranking.

## What happens to public capsules

| Public capsules today | Stickers |
|---|---|
| Leave a capsule here | Stick a sticker here |
| Capsule rack with filters | Sticker board |
| Sender's profile picture on the bottle | Placer's profile picture on the sticker |
| Text, question lock, time tags | Removed (no text) |
| Report and admin rack contents | Not needed: every sticker is ours |
| "N capsules here" when out of reach | "N stickers here" |
| Create step 1's 給路過的人 recipient | Removed |

Removing public capsules is a separate step after this plan is approved. Existing public capsules need a decision then: deliver them to their openers, or delete them.

## Questions for Roy

1. Are the coin amounts and the pack price (100) right?
2. When a capsule with stickers is opened, does the recipient get those stickers in their own sticker book, or do they stay in the capsule only?
3. Board size: keep only the newest 30 stickers on a Waypost, or no limit?
4. Are the rarity odds and level-up costs right?

## Art

- Codex's test (#278): three Taipei stickers that read at 56 px, and a four-layer pack with recorded keyframes (sway, shake, strip lift, open, release). The demo plays them. Review notes: the pack's inside layer (three sticker backs peeking out) is hard to read at phone size; eye highlights are faint.
- Still to draw: the gold coin, then the remaining stickers per city once Roy approves the test.
- Rules: [STYLE.md](../../design/art/STYLE.md) section 3 (stickers and pack, added in #278).

## Who does what (after approval)

- **Claude (UI):** the coin counter, the Shop's sticker packs, pack opening, the sticker book and collection, level up, the Waypost board, stickers in Create step 2 and on the opened capsule, the friend's sticker book.
- **Codex:** coins (balance, earning, spending), sticker catalogue and ownership, buying packs, level up, board placement, stickers sealed in capsules, removing public capsules, and the art.

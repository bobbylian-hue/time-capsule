# Stickers (貼紙)

Status: draft for Roy to try. Demo: [stickers.html](demos/stickers.html). Nothing is built, and public capsules stay until Roy approves this plan.

## Why

On 2026-12-05 Roy decided to remove public capsules, because moderating strangers' text is too hard. Stickers replace them: you still leave something at a Waypost for whoever comes by, but it has no text, so there's nothing to moderate.

Roy's reference is kepigame's シールあつめ (sticker collecting: packs, five tiers, a free-form sticker book). We keep its loop: play earns coins, coins buy packs. There's no market and no trading.

## The rules

1. **Stickers.** Each city has a series of about six stickers: things the city is known for, each with a face (Taipei: bubble tea, pineapple cake, North Gate…). Seasonal series may come later.
2. **Five tiers**, the same picture with a code-drawn effect:
   - 普通 / Normal: the white die-cut edge.
   - 閃亮 / Glitter: a shine sweeps from left to right.
   - 膨膨 / Puffy: thicker edge, a soft raised highlight and a deeper shadow.
   - 寶石 / Jewel: a rainbow edge plus glitter and sparkles.
   - 傳說 / Legend: a thick brass rim, glow and sparkles.
   Codex draws each sticker once; the app draws the tiers.
3. **Gold coins (金幣)**, a new currency (Roy, 2026-12-06). A brass coin with a four-point star, nothing like a wax ball.
   - Earned in play: Today's Hunt 40 (plus its wax balls), a Landmark win 60, a Corrupted Capsule caught 10 (plus its vessel copies), a Waypost spin 5 (plus its 10 wax balls). The amounts are proposals.
   - Spent only in the Shop: sticker packs and sticker level ups. Coins never buy wax balls, so fights stay about play. Coins can't be bought with money for now.
4. **Packs come from the Shop.** A city pack costs 100 coins and holds 3 stickers from that city's series. The Shop shows each city's pack in a row you swipe, with the tier odds under it. Brand and numbered vessels stay in the Shop as today.
   - **Vessels don't come from packs** (Roy chose this). You still get them by catching, winning and brand editions.
   - Proposed odds per sticker: Normal 90%, Glitter 8%, Puffy 1.6%, Jewel 0.38%, Legend 0.02%.
   - Opening: tap the pack to tear it, then the three stickers pop out one by one with their tier and a NEW tag.
5. **Sticker book (貼紙簿)** in Cabinet, beside the Capsule Album.
   - **My pages:** one page per city. Tap a sticker in the tray to stick it on the page, then drag it anywhere and turn it with the handle. × peels it off and puts it back in the tray.
   - **Collection:** a numbered grid per city with outlines for stickers you haven't found, the city's progress (台北 4 / 6), and dots for the tiers you own.
6. **Level up.** 10 copies of one sticker at one tier, plus coins (Normal 20, Glitter 50, Puffy 100), make 1 copy of the next tier, up to Jewel. Legend only comes from packs.
7. **Waypost sticker board** (replaces the capsule rack).
   - After a spin the doors open onto a wooden board instead of the rack.
   - Everyone's stickers sit where they were placed, tilted, with the placer's profile picture small at the corner.
   - **Stick a sticker here** is the wax-red button, where Leave a capsule here was. Pick a spare sticker, drag and turn it on the board, then Stick it. It uses up that copy.
   - One sticker per player per Waypost. Sticking a new one replaces yours.
   - Tap someone's sticker to see who placed it and when. If they're a friend, you can open their sticker book.
8. **Stickers on letters.** In Create step 2 you can stick up to 5 stickers on a letter to a friend or to future you, or on your own page of a group capsule. Stick, drag, turn and peel work as in the book. Each one uses a copy. They're sealed with the letter, so the recipient only sees them when it opens.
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

Removing public capsules (Create's 給路過的人, the rack and their backend) is a separate step after this plan is approved. Existing public capsules need a decision then: deliver them to their openers, or delete them.

## Questions for Roy

1. Are the coin amounts and the pack price (100) right?
2. When a letter with stickers is opened, does the recipient get those stickers in their own book, or do they stay on the letter only?
3. Board size: keep only the newest 30 stickers on a Waypost, or no limit?
4. Is the level-up cost (10 copies + 20/50/100 coins) right?

## Art

Codex is drawing a test of three Taipei stickers, the pack and its tear-open animation (requested 2026-12-06).


The demo uses existing vessel art with code-drawn faces as placeholders. Real stickers follow [STYLE.md](../../design/art/STYLE.md): ink line art in our palette, with a friendly face, no text, and transparent backgrounds so the app can draw the die-cut edge and tier effects.

## Who does what (after approval)

- **Claude (UI):** the coin counter, the Shop's sticker packs, pack opening, stickers on letters, sticker book, collection, level up, the Waypost board and the friend's book view, all under `mobile/`.
- **Codex:** coins (balance, earning in hunts, spins, catches and Landmark wins, spending in the Shop), sticker catalogue and ownership tables, buying packs, level up, board placement, removing public capsules, and sticker art.

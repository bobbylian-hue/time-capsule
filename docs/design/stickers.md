# Stickers (貼紙)

Status: draft for Roy to try. Demo: [stickers.html](demos/stickers.html). Nothing is built, and public capsules stay until Roy approves this plan.

## Why

On 2026-12-05 Roy decided to remove public capsules, because moderating strangers' text is too hard. Stickers replace them: you still leave something at a Waypost for whoever comes by, but it has no text, so there's nothing to moderate.

Roy's reference is kepigame's シールあつめ (sticker collecting: packs, five tiers, a free-form sticker book). We keep its loop and build it from what we already have. There's no new currency, no market and no trading.

## The rules

1. **Stickers.** Each city has a series of about six stickers: things the city is known for, each with a face (Taipei: bubble tea, pineapple cake, North Gate…). Seasonal series may come later.
2. **Five tiers**, the same picture with a code-drawn effect:
   - 普通 / Normal: the white die-cut edge.
   - 閃亮 / Glitter: a shine sweeps from left to right.
   - 膨膨 / Puffy: thicker edge, a soft raised highlight and a deeper shadow.
   - 寶石 / Jewel: a rainbow edge plus glitter and sparkles.
   - 傳說 / Legend: a thick brass rim, glow and sparkles.
   Codex draws each sticker once; the app draws the tiers.
3. **Packs come from play.** A pack holds 3 stickers from one city's series.
   - A Waypost spin can drop the pack of the Waypost's city. Packs go into the Waypost level drop lists we already edit in admin.
   - Finishing a city's Today's Hunt always gives that city's pack, so you can collect any city from anywhere.
   - Proposed odds per sticker: Normal 90%, Glitter 8%, Puffy 1.6%, Jewel 0.38%, Legend 0.02%.
   - Opening: tap the pack to tear it, then the three stickers pop out one by one with their tier and a NEW tag.
4. **Sticker book (貼紙簿)** in Cabinet, beside the Capsule Album.
   - **My pages:** one page per city. Tap a sticker in the tray to stick it on the page, then drag it anywhere and turn it with the handle. × peels it off and puts it back in the tray.
   - **Collection:** a numbered grid per city with outlines for stickers you haven't found, the city's progress (台北 4 / 6), and dots for the tiers you own.
5. **Level up.** 10 copies of one sticker at one tier, plus wax balls (Normal 10, Glitter 20, Puffy 40), make 1 copy of the next tier, up to Jewel. Legend only comes from packs.
6. **Waypost sticker board** (replaces the capsule rack).
   - After a spin the doors open onto a wooden board instead of the rack.
   - Everyone's stickers sit where they were placed, tilted, with the placer's profile picture small at the corner.
   - **Stick a sticker here** is the wax-red button, where Leave a capsule here was. Pick a spare sticker, drag and turn it on the board, then Stick it. It uses up that copy.
   - One sticker per player per Waypost. Sticking a new one replaces yours.
   - Tap someone's sticker to see who placed it and when. If they're a friend, you can open their sticker book.
7. **Friends** can open your sticker book, read only. There's no selling to other people, no trading and no ranking.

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

1. How often should a spin drop a pack (for example 1 spin in 5)?
2. Board size: keep only the newest 30 stickers on a Waypost, or no limit?
3. Is the level-up cost (10 copies + 10/20/40 wax balls) right?
4. Art: should Codex draw a three-sticker test (one city, faces in our ink line style) before the full series?

## Art

The demo uses existing vessel art with code-drawn faces as placeholders. Real stickers follow [STYLE.md](../../design/art/STYLE.md): ink line art in our palette, with a friendly face, no text, and transparent backgrounds so the app can draw the die-cut edge and tier effects.

## Who does what (after approval)

- **Claude (UI):** pack opening, sticker book, collection, level up, the Waypost board and the friend's book view, all under `mobile/`.
- **Codex:** sticker catalogue and ownership tables, pack drops in the spin and Today's Hunt rewards, level up, board placement, removing public capsules, and sticker art.

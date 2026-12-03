# Round 2 tuning

The sandbox and dungeon start from [the approved dodge fight](../../dodge-fight-simple.html). The sandbox uses its normal troop as the reference. The dungeon retains its six-life run budget and carries health between fights.

| Area | Setting | Value |
| --- | --- | --- |
| Macau gear | Five slots | Food Lv 2 grey, Landmark Lv 2 orange, Craft Lv 2 blue, Festival Lv 1 blue, Transport Lv 2 yellow. Transport starts unequipped. |
| Macau gear | Level and economy | City starts at Lv 7, reaches Lv 9 on equipping Transport, and switches to night at Lv 10. Start with 9 wax and 3 / 1 / 2 / 2 / 2 duplicate credits by slot. Upgrades cost 1 credit and 3 wax, cap at item Lv 5. Five equipped items light a bonus that previews +1 wax ball on the first Waypost Spin each day. |
| Macau gear | Feedback | Level ticks every 190 ms after 140 ms, or every 90 ms after 70 ms with fast-forward. Box flash 520 / 270 ms. Scene fade 700 / 300 ms. |
| Approved fight | Position and size | Lanes at 20 / 50 / 80% of width. Ground at 86% of height. A lone enemy stays at the original 36% width and 30% depth. Formation rows are at 66 / 48 / 30% height and use 34 / 30 / 26% widths. Back rows draw behind front rows. Summoned troops use 18% width. |
| Approved fight | Throws and motion | First throw at 0.8 s, then every 1.0 s. Flight 0.62 s with the original sine lob at 14% arena height, release point, spin and shrink. Jump 0.7 s at 15% arena height. Lane motion uses the original speed coefficient 18. Drag step 24% of width, flick 30 px within 160 ms. |
| Approved fight | Attacks | First attack at 1.8 s. Shot / double / wave / triple weights are 50 / 20 / 25 / 5 before 40% damage, then 35 / 25 / 25 / 15. Max 1 triple per fight, never on the last life. No pattern repeats three times. Warning is 0.85 s minus up to 0.23 s as enemy HP drops, plus 0.3 s for a triple. Shot flight 0.7 to 0.55 s, wave flight 0.62 s. The next attack starts after the warning plus a 1.25–2.10 s gap, reduced by up to 0.5 s as HP drops. One damage per hit with 1 s of protection. |
| Combat | HP, balls and targets | Sandbox starts with 3 lives, 24 wax throws at 1 damage and 4 gold throws at 2 damage. Dungeon starts with 6 lives and unlimited wax throws at 1 damage. Normal 10 HP, blue 14 HP and 1 skill, yellow 21 HP and 2 distinct skills, summoned 3 HP, formation 4 / 5 / 6 HP by row. The lob targets the nearest enemy in the selected lane at release. An empty lane or an enemy removed before impact gives a miss. Elite is selected as the attack source 65% of the time before the uniform fallback draw. |
| Elite | Tint and glow | Vessel silhouette tint at 40% opacity. Outline glow oscillates from 4 px to 9 px over 3 s in each direction. Reduced motion uses a static 6 px glow. |
| Elite | Poison | First at 2.9 s, repeating after 5.6 s when the warning area is free. Green preview 0.83 s, active pool 2.45 s. The next standard attack waits until at least 0.35 s after the pool appears. Normal hit protection applies. |
| Elite | Shield | 4 damage absorbed. A hit that breaks the bubble spends its full damage there. |
| Elite | Summon | Once at 2.45 s, spawns up to 2 smaller copies in free cells. |
| Elite | Haste | Warning and attack flight ×0.72. Delay after warning ×0.65. |
| Elite | Heal | Up to +2 HP every 3.8 s, capped at max HP. Green pulse lasts 0.62 s. |
| Gates | Motion, dimensions and hit | Each tile is 22% of arena width and sits 4.5% of arena height ahead of its row centre. It moves from 11% off the left edge to 11% off the right edge, fading on exit. Travel speeds as fractions of arena width/s are ×2 at 0.84, ×10 at 1.10, −1 at 0.29. The lob must cross the tile’s row within its visible width. Each tile applies once per ball, with a damage floor of 0. |
| Gates | Schedule and odds | Sandbox toggle enables the stream. The dungeon enables it in 60% of encounters. First gate after 1.4–3.3 s, then a random 2–4 s wait after each exit. Only one tile at a time. Each gate rolls 66% ×2, 4% ×10, 30% −1 and picks one of the three rows uniformly. |
| Dungeon | Run structure | 4 or 5 fights, equally likely. Starts with one normal troop, then a four-troop formation, blue elite and optional second normal in shuffled order. Yellow elite always last. Sandbox formation uses 5 troops. Vessels reuse a pool of 7. |
| Dungeon | Cards | Draw 3 distinct cards from a pool of 5 between fights. A duplicate raises its level to Lv 2 or Lv 3. Max-level cards leave the pool. |
| Card | Easy Aim, Lv 1 / 2 / 3 | Lane motion coefficient 22 / 26 / 30. It shortens lane settling while preserving the approved uninterrupted throw schedule. |
| Card | Frequent Hit, Lv 1 / 2 / 3 | 0.76 / 0.63 / 0.52 s between throws. |
| Card | Hard Hit, Lv 1 / 2 / 3 | +1 / +2 / +3 damage per ball before any gate. |
| Card | Restore, Lv 1 / 2 / 3 | Recover 1 / 2 / 3 HP at the start of each remaining fight, capped at 6. |
| Card | Shield, Lv 1 / 2 / 3 | Block the first 1 / 2 / 3 hits of each remaining fight. |
| Rewards and pace | Dungeon win and demo controls | 8 wax balls in grey, 1 copy of the blue elite’s vessel in blue, 2 copies of the final elite’s vessel in yellow. Fast-forward runs two normal simulation steps per frame. Outcome delay keeps the reference’s 1 s on win and 0.5 s on loss. |

## Changes outside the fight features

The standalone pages update the title, favicon and relative art paths, and use separate demo storage keys for language and hand-ball size. The desktop sandbox settings and mobile sheet replace the reference demo’s mode picker. The three hand-ball sizes remain in settings. The instructions are under **?** and the comparison captions are omitted. Start and modal close return keyboard focus to the arena. Open dialogs pause play. The sandbox ends in a compact result, and the dungeon uses the reference’s vertical progress track for its 4–5 encounters.

## Round 3 changes (Claude, local branch claude/play-brainstorm-r3)

| Area | Setting | Value |
| --- | --- | --- |
| Gates | Look | Framed tile with a shine sweep. ×2 blue with brass border, ×10 brass with a strong glow, −1 cracked plum that wobbles. Pops and floats its value when a ball passes through. |
| Gates | Timing | Each gate crosses once, left to right, fading in and out at the edges. Crossing time: ×10 4.2 s, ×2 5.6 s, −1 8.5 s. Next gate 1.2–2.6 s after one leaves. Tile is 20% of the arena wide. |
| Card | Homing (replaces Easy Aim) | Only steers balls that would miss (no enemy in your lane). Lv 1: next lane. Lv 2: any lane, nearest lane first, then front row. Lv 3: every ball goes to an elite while one is alive. The ball leaves straight, then bends late (x eased by k²). Lane slide speed is back to the approved value. |
| Troops | Generic troop | Placeholder "mite" drawn in code (plum wax creature with a cracked brass seal), no crack overlay. Used for the sandbox's Normal mode, formations, summons, and the dungeon's ordinary fights. Named vessels appear only as blue and yellow elites. |
| Dungeon | Ordinary fights | A pair of generic troops (7 HP each, rows 0 and 1, different lanes) replaces the single named troop. |
| Summon | Size | Summoned troops use the formation size for their row instead of 18%. |

## Round 3b (Claude, after Roy's second pass)

| Area | Setting | Value |
| --- | --- | --- |
| Gates | Colours | Two only: bonus (×2, ×10) blue with brass border; punishment (−1) cracked plum. |
| Gates | Movement | Slides in from the left, then sweeps across the arena 3 times (turning at the sides with an eased slow-down) and leaves on the right if nobody hits it. A ball through it takes the effect and uses the gate up (pop + fade 0.32 s). Seconds per sweep: ×10 1.9, ×2 2.5, −1 3.6. Odds: ×10 6%, ×2 60%, −1 34%. |
| Troops | Count | 1–3 enemies per fight. A formation is 3 troops, one per lane, each on a different row. Summons never take the field above 3. |
| Attacks | Lone troop / elites | Unchanged full table (shot, double, wave, triple). An elite only starts an attack when nothing else is in the air. |
| Attacks | Groups of 2–3 ordinary troops | Take turns in order; each fires one aimed shot from its own position (0.85 s warning, 0.7 s flight), or now and then a wave (22%, only when nothing is in the air). Shots overlap, next one 0.95–1.45 s later, but never more than 2 lanes under fire at once. With an elite on the field, the elite takes about half the turns. |

## Round 3c (Claude, Roy's notes)

| Change | Value |
|---|---|
| Front row (row 0) | Gates only; troops stand in rows 1–2, never all on one row |
| Gate movement | Pong: constant speed, hard bounce with a squash, 4 bounces, then out on the right |
| Gate speed (arena widths/s) | ×3 0.62, ×2 0.50, −1 0.34 |
| Gate odds | ×3 18%, ×2 48%, −1 34% (×10 removed) |
| Gate look | Glass pane in a frame: clear blue glass + brass frame (bonus), smoky cracked plum glass + dark frame (punishment) |
| ×2 / ×3 | Ball comes out of the glass as 2 / 3 balls, fanning out; each goes to a different enemy, or converges on the same one |
| −1 | Glass bounces the ball back down to the lane under the gate, with the dashed reticle; 0.75 s to step aside or jump |

## Round 3d (Claude)

| Change | Value |
|---|---|
| Generic troop | Codex's Wax Crab from PR #228 (`public/art/game/troops/wax-crab.webp` + crack layer), replacing the code-drawn mite |
| Card choice | One tap picks the card and starts the next fight (0.26 s press-in); no Pick button |

## Round 3e (Claude, Roy's notes)

| Change | Value |
|---|---|
| Troop size | Lone troop / elite 0.46 of arena width (was 0.36); formation rows 0.38 / 0.34 (was 0.30 / 0.26) |
| Elite skill icons | Removed from beside the health bar; the look and attacks show the skills |
| −1 gate | No crack: just plum glass in a dark frame. Cracks are only for capsules, troops, elites and bosses |
| Skill cards | Drawn as game cards: navy face, brass frame, icon medallion, name ribbon, Lv tab. They deal in one by one; the picked card lifts and glows while the others fall away |

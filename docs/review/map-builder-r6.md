# Map Builder R6 · Private hunt monitoring and Questions

## Final screen review

Questions uses a question bubble, Activity keeps the pen, and Waypost levels sits under Capsules. In both viewport sizes the browser verified the Capsules icon’s active colour on `/admin/levels` and distinct Questions and Activity icon paths. In private hunt detail it exercised Hide and Show with a compact outline button. The stacked Hunts screen handles both the calendar deep link and the private tab.

| Screen | 繁中 phone | 繁中 desktop | English phone | English desktop |
|---|---|---|---|---|
| Starter rows | [375 px](map-builder-r4/starter-zh-375.png) | [1440 px](map-builder-r4/starter-zh-1440.png) | [375 px](map-builder-r4/starter-en-375.png) | [1440 px](map-builder-r4/starter-en-1440.png) |
| Tokyo city card | [375 px](map-builder-r4/staff-zh-375.png) | [1440 px](map-builder-r4/staff-zh-1440.png) | [375 px](map-builder-r4/staff-en-375.png) | [1440 px](map-builder-r4/staff-en-1440.png) |
| Admin navigation on Waypost levels | [375 px](map-builder-r6/nav-zh-375.png) | [1440 px](map-builder-r6/nav-zh-1440.png) | [375 px](map-builder-r6/nav-en-375.png) | [1440 px](map-builder-r6/nav-en-1440.png) |
| Private hunt detail | [375 px](map-builder-r6/hunt-zh-375.png) | [1440 px](map-builder-r6/hunt-zh-1440.png) | [375 px](map-builder-r6/hunt-en-375.png) | [1440 px](map-builder-r6/hunt-en-1440.png) |

The starter and hunt captures use the development sample on localhost:8088. The Journey capture uses an authenticated local session and a browser fixture for the held city-catalog RPC. Branches are stacked against main `0583022` in R4 → R5 → R6 order. No migration was run for this screen pass.

TypeScript and the web export passed. Vitest passed 350 tests with nine skipped. For the switch-off comparison, main and candidate web exports use the same signed-in local database clone. The unchanged older local schema is supplemented with browser responses for the owner’s remote-walk permission, city Landmarks and City Hunts. The latter two use the local rows. The comparison checks text, button and frame counts, and browser errors across nine routes and four tabs in both languages and widths.

Held migration `20261204012506`. `MAP_BUILDER_R6_BACKEND` is off in production. To exercise the authenticated local backend, use the local Supabase URL and anon key in `mobile/.env.local`, then run `cd mobile && EXPO_PUBLIC_MAP_BUILDER_R6_BACKEND=1 npm run web`. Open [the localhost screen](http://localhost:8088/admin/questions). For the signed-out development sample use `EXPO_PUBLIC_ADMIN_SAMPLE=1 npm run web` from `mobile`.

Private hunts are listed across all cities. The detail shows mapped quests and a fixed guide, or indicates that the guide appears near a player. The progress table is excluded from viewer responses. The answer RPC requires owner or admin and logs the view without copying answers into Activity. Legacy organizer answers and shared quest snapshots each have a read path. The question bank uses current route templates, dated daily schedules and copied quest identifiers for Used in. Editing the bank preserves existing hunt snapshots.

The original draft’s local admin, moderator, viewer and regular player sessions exercised the list, map detail, progress, answers, visibility, and bank reads. Four signed-in owner browser configurations opened the private hunt, revealed its answer, hid it, and showed it again. The detail screenshots use a disposable local walk.

## Local browser captures

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile](map-builder-r6/zh-375.png) | ![Chinese desktop](map-builder-r6/zh-1440.png) |
| English | ![English mobile](map-builder-r6/en-375.png) | ![English desktop](map-builder-r6/en-1440.png) |

| Private hunt | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Chinese mobile detail](map-builder-r6/hunt-zh-375.png) | ![Chinese desktop detail](map-builder-r6/hunt-zh-1440.png) |
| English | ![English mobile detail](map-builder-r6/hunt-en-375.png) | ![English desktop detail](map-builder-r6/hunt-en-1440.png) |

## Located questions on the map

In the original draft checks at both widths in each language, opening ＋ Question and tapping the city map opened the question editor with coordinates and the Chinese and English place names read from the tiles. The desktop tap returned 桂竹仔林 / Kuizhutsailin and the phone tap returned 內湖科技園區 / Neihu Technology Park.

| Language | 375 px | 1440 px |
|---|---|---|
| Traditional Chinese | ![Traditional Chinese mobile](map-builder-r6/bank-map-zh-375.png) | ![Traditional Chinese desktop](map-builder-r6/bank-map-zh-1440.png) |
| English | ![English mobile](map-builder-r6/bank-map-en-375.png) | ![English desktop](map-builder-r6/bank-map-en-1440.png) |


## Re-review interaction checks

At 375 px the first question appeared below the collapsed Filters row. Opening Filters, selecting Published, and closing the row displayed the new selection in its summary. The 1440 px layout kept all filter groups visible. Both widths displayed located pins and returned to the private hunt list through the detail’s back link in each language.

## Earlier migration verification on main `c6e8962`

`npm run typecheck`, `npm test` (348 passed, 9 skipped) and `npx expo export --platform web` passed. The switch-off comparison used the main and candidate web exports on localhost:8088, in both languages at both widths. All 52 comparisons matched main for visible text, button counts and frame counts, with zero page errors. Only the live wave countdown and relative Activity times were normalized. The routes were Overview, city map, Hunts, Corrupted Capsules, Levels, Review queue, Members, Activity and Journey. Explore, Passport, Today’s Hunt calendar and City Hunts were also opened.

Each held migration passed alone on a disposable local database. Both local and hosted PostgreSQL ran all three together in R4 → R5 → R6 order in a transaction ending in `ROLLBACK`. The production baseline was migration `20261204011150`. The checks exercised real nearby spawns and compared their elite tiers with #240, filled nine three-quest hunt dates from a pool with eight eligible items of one type, and confirmed a reused item acquired a fresh quest snapshot. All eight older Undo function bodies were preserved. All 29 historical action/target combinations, plus unrecorded action literals in the dispatchers, were routed to the original entry point using a savepoint probe. A subsequent hosted read found zero held migration versions, release RPCs or vessel-pack buckets. The combined test is in draft #238 at `supabase/tests/map_builder_r456_rollback.sql`.

The original local database was restored at migration `20261122225909` with zero auth users. All seven Time Capsule containers were verified stopped, and the original Docker volume was preserved.


## Rebased draft — 2026-12-05

Draft #238 now targets main `65af4cf` after R5 went live. The diff contains the R6 Questions and private hunt monitoring work. Conflicts were limited to the task board, where both release entries were kept. Migration `20261204012506` and the production R6 switch stay held for Claude's review.

TypeScript, 351 Vitest tests (nine skipped), and the web export passed on the rebase. The local development sample showed the mobile navigation and expandable question filters. The question map did not load in that signed-out sample because the existing hunt-loop backend is enabled and its question-pool read requires an admin session. The earlier map captures and authenticated checks above are from the original review.

## Production release — 2026-12-05

Claude's styling PR #267 passed CI `47500059152` and merged into the R6 branch as `7750d10`. The rebase kept both task-board entries. CI `47500217445` passed on `2f129a8`, and Roy's account squash-merged #238 as `0642484`. Production deployment `dpl_4yx6vs6pDuV8WhuGjwCgGQR6ergU` served that merge with R6 off. The signed-in browser still showed the existing Hunts question pool. The Private hunts tab and the Questions navigation were absent, and the Questions URL returned to Overview.

Hosted rehearsal rolled back the R6 migration and its fixtures. Viewer and moderator answer reads were denied. Editor answer reads wrote Activity without copying answers into the audit payload. The fixture passed Hide and Show with both Undos, question filters and draft save, the live R5 pack Undo, the organizer grant Undo used by the D1 workflow, and Beijing Activity 3448. D1 co-admin add and remove still worked through their own RPCs. Existing dispatcher, hunt, dungeon, fight and acquisition functions kept their bodies and execution settings.

`db push --remote --dry-run --include-all` listed only `20261204012506_map_builder_r6.sql`. `db push --remote --include-all --yes --skip-vault` applied only that version. Owner commit `4692e45` removed the development guard and regenerated hosted public types. Vercel served `dpl_BHYBKHJQyYpcw6FrbUws8vtWv8yD` with `EXPO_PUBLIC_MAP_BUILDER_R6_BACKEND=1`. TypeScript, 352 Vitest tests (nine skipped) and production web export passed.

Twelve signed-in browser checks covered viewer, moderator and editor at 375 and 1440 px in Traditional Chinese and English. Each role opened the list, detail and map. Viewers saw no player progress or moderation controls. Moderators saw progress and moderation with no answer control. Editors saw progress and opened the test answer four times. Activity recorded four editor reads and zero from the other roles. Browser Activity Undo restored visibility after Hide and restored the hidden state after Show. The fixture was visible again before cleanup.

Questions passed filter, list and map checks in all four configurations. The city map opened a new question seeded with coordinates and available tile names in all four configurations. One mobile tap returned only a Traditional Chinese place name, and the English field stayed editable. A different mobile tap populated both names and saved a located Taipei draft. The five disposable accounts, hunt, quests, question and test Activity rows were removed. All 57 cleanup checks returned zero. The local Supabase stack stayed stopped.

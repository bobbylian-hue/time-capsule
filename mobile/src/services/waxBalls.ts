// Wax balls are unlimited (Roy, 2026-12-23): you throw them, but nobody counts, earns or runs out of them.
/** Switch on when the fight functions no longer check or spend wax balls, and spins, hunts and puzzles no longer pay them. */
export const UNLIMITED_BALLS_BACKEND = false;
/** Hides every count and wax reward. Development shows it early; production waits, so nobody meets a limit they can't see. */
export const UNLIMITED_BALLS = UNLIMITED_BALLS_BACKEND || (typeof __DEV__ !== "undefined" && __DEV__);
/** More than any fight can throw. */
export const ENDLESS = { wax: 9999, gold: 0 };
/** What the server already pays in gold coins (private.stickers_config). */
export const COINS = { todaysHunt: 40, spin: 5 };

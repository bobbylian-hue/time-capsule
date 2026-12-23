// Enable after the Release 4 (city levels) migration and hosted type regeneration.
export const CITY_LEVELS_BACKEND = false;
export const CITY_LEVELS_SAMPLE = !CITY_LEVELS_BACKEND && typeof __DEV__ !== "undefined" && __DEV__;
export const CITY_LEVELS = CITY_LEVELS_BACKEND || CITY_LEVELS_SAMPLE;

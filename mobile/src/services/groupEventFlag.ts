/** Switch on when private hunts send `play_mode`, and `private_hunt_lobby` and `private_hunt_memory` are applied. */
export const GROUP_EVENT_BACKEND = false;
export const GROUP_EVENT_SAMPLE = !GROUP_EVENT_BACKEND && typeof __DEV__ !== "undefined" && __DEV__;
export const GROUP_EVENT = GROUP_EVENT_BACKEND || GROUP_EVENT_SAMPLE;

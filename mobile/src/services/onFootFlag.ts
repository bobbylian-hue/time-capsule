/** Switch on when hunts send `style`, City Hunts send `route_mode`, `pickup_radius_m` and `punches`, and the `hunt_route`, `city_replays` and `my_replays` functions are applied. */
export const ON_FOOT_HUNT_BACKEND = false;
export const ON_FOOT_SAMPLE = !ON_FOOT_HUNT_BACKEND && typeof __DEV__ !== "undefined" && __DEV__;
export const ON_FOOT_HUNT = ON_FOOT_HUNT_BACKEND || ON_FOOT_SAMPLE;

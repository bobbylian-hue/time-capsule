import { distanceMeters } from "../../../services/data";
type Spot = { lat: number; lng: number };
/** How long the figure takes to hop between two pins: short hops are quick, far ones take up to 3 seconds. */
export const hopMs = (from: Spot, to: Spot) =>
  Math.round(Math.min(3000, Math.max(1100, distanceMeters(from.lat, from.lng, to.lat, to.lng) * 2.2)));

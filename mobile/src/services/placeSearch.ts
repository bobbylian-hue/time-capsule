// Admin map search: find a spot by address or place name (Photon, built on OpenStreetMap like our tiles),
// by coordinates, or by a pasted Google Maps link. Searching only moves the map; the admin still taps to place.
export type Found = { label: string; sub: string; lat: number; lng: number };

const valid = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** "25.0338, 121.5645" or "25.0338 121.5645". */
export function parseCoords(text: string): { lat: number; lng: number } | null {
  const m = text.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,，\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return valid(lat, lng) ? { lat, lng } : null;
}

/** A full Google Maps link. The place's own pin (!3d…!4d…) wins over the camera (@lat,lng). Short links can't be read here. */
export function parseMapsLink(text: string): { lat: number; lng: number } | "short" | null {
  const t = text.trim();
  if (!/^https?:\/\//i.test(t) || !/google\.[a-z.]+\/maps|maps\.google\.|goo\.gl|maps\.app/i.test(t)) return null;
  const pick = (re: RegExp) => { const m = t.match(re); if (!m) return null; const lat = Number(m[1]), lng = Number(m[2]); return valid(lat, lng) ? { lat, lng } : null; };
  const found = pick(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ?? pick(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
    ?? pick(/[?&](?:q|ll|query|center|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i);
  if (found) return found;
  return /goo\.gl|maps\.app/i.test(t) ? "short" : null;
}

const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
};

/** Photon's answer, kept to places within 60 km of the city. */
export function photonResults(json: any, near: { lat: number; lng: number }): Found[] {
  const out: Found[] = [];
  for (const f of json?.features ?? []) {
    const [lng, lat] = f?.geometry?.coordinates ?? [];
    if (!valid(lat, lng) || km(near, { lat, lng }) > 60) continue;
    const p = f.properties ?? {};
    const street = [p.street, p.housenumber].filter(Boolean).join(" ");
    const label = p.name || street || p.city || "";
    if (!label) continue;
    const sub = [p.name ? street : "", p.district, p.city].filter((x) => x && x !== label).join(" · ");
    out.push({ label, sub, lat, lng });
  }
  return out;
}

export async function searchPlaces(text: string, near: { lat: number; lng: number }, language: "zh" | "en"): Promise<Found[]> {
  const q = new URLSearchParams({ q: text.trim(), limit: "8", lat: String(near.lat), lon: String(near.lng), ...(language === "en" ? { lang: "en" } : {}) });
  const res = await fetch(`https://photon.komoot.io/api/?${q}`);
  if (!res.ok) throw new Error("search_failed");
  return photonResults(await res.json(), near).slice(0, 5);
}

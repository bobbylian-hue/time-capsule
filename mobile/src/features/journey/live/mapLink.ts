// What the app tells the live map's page. The page can start again by itself at any time (a phone short of memory, a
// changed page), so whatever it needs to look the same is kept here and sent again each time it says it is ready.

type Message = { type: string; runs?: unknown[] };
const CAMERA = ["recenter", "focus", "city", "cityView", "fit"];

export function mapLink(send: (m: object) => void) {
  let live = false;
  // Commands sent before the map has loaded wait for it, so a screen can frame the map as it opens.
  let waiting: object[] = [];
  const kept = new Map<string, object>();
  const keep = (m: Message) => {
    if (CAMERA.includes(m.type)) kept.set("camera", m);
    else if (m.type === "sport" || m.type === "speed" || m.type === "runsFit" || m.type === "runsWho") kept.set(m.type, m);
    else if (m.type === "runs") {
      for (const k of ["runs", "runsFit", "runsWho"]) kept.delete(k);
      if (m.runs?.length) kept.set("runs", m);
    }
  };
  return {
    post(m: object) {
      keep(m as Message);
      if (live) send(m); else waiting.push(m);
    },
    /** The page has loaded, for the first time or again. */
    ready() {
      const list = live ? ["speed", "camera", "sport", "runs", "runsFit", "runsWho"].flatMap((k) => kept.get(k) ?? []) : waiting;
      live = true; waiting = [];
      list.forEach(send);
    },
  };
}

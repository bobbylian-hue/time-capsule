import { expect, it } from "vitest";
import { mapLink } from "./mapLink";

const link = () => { const sent: { type: string }[] = []; return { sent, types: () => sent.splice(0).map((m) => m.type), ...mapLink((m) => sent.push(m as { type: string })) }; };

it("holds commands until the map has loaded", () => {
  const l = link();
  l.post({ type: "city" }); l.post({ type: "runs", runs: [1] });
  expect(l.types()).toEqual([]);
  l.ready();
  expect(l.types()).toEqual(["city", "runs"]);
  l.post({ type: "runsAt" });
  expect(l.types()).toEqual(["runsAt"]);
});
it("sends a replay again when the map starts again, with the runner you were watching", () => {
  const l = link();
  l.ready();
  for (const type of ["city", "sport", "runs", "runsFit", "runsWho", "runsAt", "ping"]) l.post({ type, runs: [1] });
  l.types(); l.ready();
  expect(l.types()).toEqual(["city", "sport", "runs", "runsFit", "runsWho"]);
});
it("forgets a replay that was closed", () => {
  const l = link();
  l.ready();
  l.post({ type: "runs", runs: [1] }); l.post({ type: "runsFit" }); l.post({ type: "runs", runs: [] }); l.post({ type: "recenter" });
  l.types(); l.ready();
  expect(l.types()).toEqual(["recenter"]);
});

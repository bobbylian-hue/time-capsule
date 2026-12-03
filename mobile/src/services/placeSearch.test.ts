import { describe, expect, it } from "vitest";
import { parseCoords, parseMapsLink, photonResults } from "./placeSearch";

describe("admin map search", () => {
  it("reads coordinates", () => {
    expect(parseCoords("25.0338, 121.5645")).toEqual({ lat: 25.0338, lng: 121.5645 });
    expect(parseCoords("25.0338 121.5645")).toEqual({ lat: 25.0338, lng: 121.5645 });
    expect(parseCoords("95, 121")).toBeNull();
    expect(parseCoords("信義路五段7號")).toBeNull();
  });
  it("reads Google Maps links, preferring the place's pin", () => {
    expect(parseMapsLink("https://www.google.com/maps/place/Taipei+101/@25.0339,121.5619,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d25.033976!4d121.5645389")).toEqual({ lat: 25.033976, lng: 121.5645389 });
    expect(parseMapsLink("https://www.google.com/maps/@22.1937,113.5399,18z")).toEqual({ lat: 22.1937, lng: 113.5399 });
    expect(parseMapsLink("https://maps.google.com/?q=1.2868,103.8545")).toEqual({ lat: 1.2868, lng: 103.8545 });
    expect(parseMapsLink("https://maps.app.goo.gl/AbCdEf")).toBe("short");
    expect(parseMapsLink("https://example.com/@25,121")).toBeNull();
  });
  it("keeps results near the city and labels them", () => {
    const near = { lat: 25.04, lng: 121.56 };
    const json = { features: [
      { geometry: { coordinates: [121.5645, 25.0338] }, properties: { name: "台北101", street: "信義路五段", housenumber: "7", district: "信義區", city: "臺北市" } },
      { geometry: { coordinates: [139.7, 35.68] }, properties: { name: "Far away" } },
      { geometry: { coordinates: [121.53, 25.03] }, properties: { street: "Xinyi Rd", housenumber: "100" } },
    ] };
    expect(photonResults(json, near)).toEqual([
      { label: "台北101", sub: "信義路五段 7 · 信義區 · 臺北市", lat: 25.0338, lng: 121.5645 },
      { label: "Xinyi Rd 100", sub: "", lat: 25.03, lng: 121.53 },
    ]);
  });
});

import type { MatchConditions, VenueDef } from "@/lib/data/types";
import { makeRng } from "./rng";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round = (v: number) => Math.round(v);

export function matchConditions(venue: VenueDef, seed: string): MatchConditions {
  const rng = makeRng("conditions", venue.id, seed);
  const jitter = () => (rng() * 2 - 1) * 16;

  const bounce = clamp(round(venue.pitch.bounce + jitter()), 24, 96);
  const pace = clamp(round(venue.pitch.pace + jitter()), 18, 95);
  const spin = clamp(round(venue.pitch.spin + jitter()), 18, 96);
  const batting = clamp(round(venue.pitch.batting + jitter()), 28, 96);
  const dew = clamp(round(venue.pitch.dew + (rng() * 2 - 1) * 22), 5, 95);
  const boundaryStraight = clamp(round(venue.boundaries.straight + (rng() * 2 - 1) * 2), 58, 92);
  const boundarySquare = clamp(round(venue.boundaries.square + (rng() * 2 - 1) * 2), 54, 88);

  let surface = "Balanced surface";
  if (spin >= 64 && bounce <= 58) surface = "Dry, turning surface";
  else if (batting >= 80 && bounce >= 66) surface = "Hard, batting-friendly surface";
  else if (pace >= 64 && bounce >= 64) surface = "Green, seam-friendly surface";
  else if (bounce <= 48) surface = "Low, tricky surface";
  else if (dew >= 70) surface = "Dew-affected batting surface";

  let weather = "Clear";
  if (dew >= 72) weather = "Humid, heavy dew expected";
  else if (dew >= 52) weather = "Warm, dew likely after sunset";
  else if (dew <= 24) weather = "Dry and still";
  if (rng() < 0.18) weather = "Overcast — swing may come into play";

  const factors: string[] = [];
  if (bounce >= 70) factors.push("good bounce");
  if (bounce <= 50) factors.push("low bounce");
  if (spin >= 65) factors.push("spin assistance");
  if (pace >= 62) factors.push("extra pace");
  if (batting >= 80) factors.push("easy scoring");
  if (dew >= 62) factors.push("dew for chases");
  if (boundarySquare <= 62) factors.push("short square boundaries");
  if (boundaryStraight >= 80) factors.push("big straight boundary");

  const report = `Expected ${surface.toLowerCase()} with ${factors.length ? factors.join(", ") : "even carry"}. ${
    dew >= 60
      ? "The outfield will get quicker as the evening goes on, which may favour the chasing side."
      : "The surface should offer a consistent contest through the innings."
  }`;

  return {
    surface,
    bounce,
    pace,
    spin,
    batting,
    dew,
    boundaryStraight,
    boundarySquare,
    weather,
    report,
  };
}

export function venueAsConditions(venue: VenueDef): MatchConditions {
  return {
    surface: venue.surface,
    bounce: venue.pitch.bounce,
    pace: venue.pitch.pace,
    spin: venue.pitch.spin,
    batting: venue.pitch.batting,
    dew: venue.pitch.dew,
    boundaryStraight: venue.boundaries.straight,
    boundarySquare: venue.boundaries.square,
    weather: "Reference conditions",
    report: venue.notes,
  };
}

export function conditionBars(c: MatchConditions) {
  return [
    { label: "Bounce", value: c.bounce },
    { label: "Pace", value: c.pace },
    { label: "Spin", value: c.spin },
    { label: "Batting", value: c.batting },
    { label: "Dew", value: c.dew },
  ];
}

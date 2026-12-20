import type {
  FranchiseState,
  MatchConditions,
  PlayerDef,
  PlayerDynamic,
  SeasonDef,
  VenueDef,
} from "@/lib/data/types";
import { clamp } from "./rng";

export type Phase = "Powerplay" | "Middle overs" | "Death overs";

export const PHASES: Phase[] = ["Powerplay", "Middle overs", "Death overs"];

export function phaseForOver(over: number): Phase {
  const o = Math.floor(over);
  if (o < 6) return "Powerplay";
  if (o < 15) return "Middle overs";
  return "Death overs";
}

export function effectiveForm(p: PlayerDef, dyn?: PlayerDynamic): number {
  return dyn?.form ?? p.form;
}

export function effectiveFitness(p: PlayerDef, dyn?: PlayerDynamic): number {
  return dyn?.fitness ?? p.fitness;
}

export function baseRating(p: PlayerDef): number {
  const a = p.attributes;
  const bat =
    0.28 * a.technique +
    0.26 * a.power +
    0.18 * a.rotation +
    0.16 * a.composure +
    0.12 * a.temperament;
  const bowl =
    0.24 * ((a.pace + a.spin) / 2) +
    0.2 * a.control +
    0.16 * a.variation +
    0.14 * ((a.pp + a.middle + a.death) / 3) +
    0.1 * a.seam +
    0.06 * a.swing +
    0.06 * a.yorker;
  const field = 0.5 * a.fielding + 0.5 * a.keeping;
  const fitness = (a.fitness + a.consistency) / 2;

  let rating: number;
  if (p.role === "BAT") rating = 0.78 * bat + 0.12 * field + 0.1 * fitness;
  else if (p.role === "WK") rating = 0.68 * bat + 0.22 * field + 0.1 * fitness;
  else if (p.role === "BWL") rating = 0.78 * bowl + 0.12 * field + 0.1 * fitness;
  else rating = 0.42 * bat + 0.42 * bowl + 0.08 * field + 0.08 * fitness;
  return clamp(Math.round(rating), 20, 99);
}

export function currentRating(p: PlayerDef, dyn?: PlayerDynamic): number {
  const a = p.attributes;
  const form = effectiveForm(p, dyn);
  const fitness = effectiveFitness(p, dyn);
  const ageMod = p.age <= 23 ? 1.5 : p.age >= 34 ? -1.5 : 0;
  const formMod = (form - 50) * 0.35;
  const fitMod = (fitness - 92) * 0.25;
  return clamp(baseRating(p) + formMod + fitMod + ageMod + (p.potential - 70) * 0.06, 20, 99);
}

/** Batting phase ability adjusted for pitch and form. */
export function battingPhaseRating(
  p: PlayerDef,
  phase: Phase,
  conditions: MatchConditions,
  dyn?: PlayerDynamic,
): number {
  const a = p.attributes;
  let base: number;
  if (phase === "Powerplay") {
    base = 0.32 * a.technique + 0.28 * a.rotation + 0.2 * a.pp + 0.2 * a.composure;
  } else if (phase === "Middle overs") {
    base = 0.3 * a.technique + 0.26 * a.middle + 0.24 * a.composure + 0.2 * a.rotation;
  } else {
    base = 0.44 * a.power + 0.22 * a.death + 0.2 * a.composure + 0.14 * a.technique;
  }
  base += (conditions.batting - 60) * 0.12;
  base += (conditions.bounce - 50) * 0.04;
  base += (effectiveForm(p, dyn) - 50) * 0.16;
  base += (effectiveFitness(p, dyn) - 92) * 0.12;
  return clamp(base, 20, 99);
}

/** Bowling phase ability adjusted for pitch and form. */
export function bowlingPhaseRating(
  p: PlayerDef,
  phase: Phase,
  conditions: MatchConditions,
  dyn?: PlayerDynamic,
): number {
  const a = p.attributes;
  const isSpin = a.spin > a.pace;
  const skill = isSpin
    ? 0.3 * a.spin + 0.26 * a.variation + 0.24 * a.control + 0.2 * a.bounce
    : 0.3 * a.pace + 0.2 * a.seam + 0.2 * a.swing + 0.18 * a.control + 0.12 * a.bounce;
  const phaseSkill = phase === "Powerplay" ? a.pp : phase === "Middle overs" ? a.middle : a.death;
  let base = 0.68 * skill + 0.32 * phaseSkill;
  base += isSpin
    ? (conditions.spin - 50) * 0.12 - (conditions.dew - 50) * 0.05
    : (conditions.pace - 50) * 0.09 + (conditions.bounce - 50) * 0.08 + (conditions.dew - 50) * 0.04;
  base += (effectiveForm(p, dyn) - 50) * 0.14;
  base += (effectiveFitness(p, dyn) - 92) * 0.12;
  return clamp(base, 20, 99);
}

/**
 * Venue suitability. Returns a -18..+18 influence (NOT a guarantee).
 * It weights the player's real skills against the current surface, boundary
 * sizes and dew, so a new player with no ground history is still evaluated.
 */
export function venueFit(
  p: PlayerDef,
  venue: VenueDef,
  conditions: MatchConditions,
): number {
  const a = p.attributes;
  const smallBoundary = 70 - conditions.boundarySquare;

  const powerValue = clamp(
    0.5 + smallBoundary / 110 + (conditions.batting - 60) / 240,
    0.2,
    0.85,
  );
  const techniqueValue = clamp(
    0.5 + (100 - conditions.batting) / 260 + conditions.bounce / 320,
    0.25,
    0.8,
  );
  const battingScore =
    0.44 * a.power * powerValue +
    0.34 * a.technique * techniqueValue +
    0.22 * a.rotation;

  const spinRelevance = clamp(
    0.2 + (conditions.spin / 100) * 0.9 - (conditions.dew / 100) * 0.3,
    0.1,
    1,
  );
  const paceRelevance = clamp(
    0.2 + ((100 - conditions.spin) / 100) * 0.5 + conditions.bounce / 260 + conditions.pace / 320,
    0.1,
    1,
  );
  const spinScore =
    a.spin * spinRelevance + 0.4 * a.variation + 0.4 * a.control + 0.2 * a.bounce;
  const paceScore =
    a.pace * paceRelevance +
    0.2 * a.bounce +
    0.2 * a.seam +
    0.3 * a.control +
    0.1 * a.swing;

  const bowlScore = Math.max(
    spinScore * (a.spin >= a.pace ? 1 : 0.72),
    paceScore * (a.pace >= a.spin ? 1 : 0.72),
  );

  let fit: number;
  if (p.role === "BAT") fit = (battingScore - 56) * 0.5;
  else if (p.role === "BWL") fit = (bowlScore - 56) * 0.5;
  else if (p.role === "WK") fit = (battingScore - 56) * 0.35 + (a.keeping - 70) * 0.12;
  else fit = (battingScore + bowlScore) / 2 - 56 * 0.5;

  // Historical ground familiarity is a small, deterministic extra. Players
  // with little ground history are still judged on the skills above.
  const history = ((p.id.charCodeAt(0) + p.id.length * 7) % 11) - 5;
  fit += history * 0.35;

  return clamp(fit, -18, 18);
}

export function roleCounts(f: FranchiseState, playersById: Map<string, PlayerDef>) {
  const counts = { BAT: 0, BWL: 0, ALL: 0, WK: 0, overseas: 0 };
  for (const s of f.squad) {
    const p = playersById.get(s.playerId);
    if (!p) continue;
    counts[p.role] += 1;
    if (p.country !== "IND") counts.overseas += 1;
  }
  return counts;
}

export function remainingPurse(season: SeasonDef, f: FranchiseState): number {
  return Math.max(0, Math.round((season.purse - f.spent) * 10) / 10);
}

export function remainingSlots(season: SeasonDef, f: FranchiseState): number {
  return Math.max(0, season.squadLimit - f.squad.length);
}

/**
 * What a franchise should be willing to pay for a player, in crores.
 * Combines role need, budget, squad slots, venue fit, age, form and the
 * franchise's own strategy. Deliberately not a simple rating lookup.
 */
export function valuation(
  p: PlayerDef,
  f: FranchiseState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
  venue: VenueDef,
  conditions: MatchConditions,
): number {
  const counts = roleCounts(f, playersById);
  const purse = remainingPurse(season, f);
  const slots = remainingSlots(season, f);
  const rating = currentRating(p, dynamic[p.id]);
  const fit = venueFit(p, venue, conditions);

  let need = 1;
  if (p.role === "WK") need = counts.WK === 0 ? 1.45 : counts.WK === 1 ? 1.12 : 0.82;
  if (p.role === "BWL") {
    need = counts.BWL < 4 ? 1.35 : counts.BWL < 6 ? 1.12 : counts.BWL > 7 ? 0.85 : 1;
  }
  if (p.role === "ALL") need = counts.ALL < 2 ? 1.3 : counts.ALL < 4 ? 1.08 : 0.9;
  if (p.role === "BAT") need = counts.BAT < 5 ? 1.18 : counts.BAT > 8 ? 0.88 : 1;

  const overseasOk = p.country === "IND" || counts.overseas < season.overseasLimit;
  if (!overseasOk) need *= 0.45;

  let strategy = 1;
  switch (f.strategy) {
    case "aggressive":
      strategy = 1.14;
      break;
    case "frugal":
      strategy = 0.86;
      break;
    case "opportunist":
      strategy = 0.94 + (p.potential > 80 ? 0.1 : 0);
      break;
    case "squad-builder":
      strategy = 1 + (need - 1) * 0.8;
      break;
    default:
      strategy = 1;
  }

  const ageMod = p.age <= 24 ? 1.08 : p.age >= 34 ? 0.94 : 1;
  const formMod = 0.9 + (effectiveForm(p, dynamic[p.id]) - 50) / 250;
  const fitMod = 1 + fit / 180;

  // Fair market value curve, calibrated around 70 rating ≈ ₹8.00 Cr.
  const fair = Math.pow(Math.max(rating, 25) / 70, 3.1) * 8;

  let value = fair * need * strategy * ageMod * formMod * fitMod;

  // Budget pressure: very limited purses push value down; huge purses with
  // slots left push it up slightly.
  if (purse < 35) value *= 0.82;
  if (slots <= 3) value *= 1.06;
  if (purse > 75 && slots >= 8) value *= 1.05;

  // Don't let a franchise overpay relative to what it can afford.
  const reserve = slots <= 2 ? 0 : Math.min(purse * 0.12, 6);
  const maxAffordable = Math.max(0, purse - reserve);
  value = Math.min(value, maxAffordable);

  return clamp(Math.round(value * 10) / 10, 1.2, 26);
}

export function nextIncrement(currentBid: number): number {
  if (currentBid <= 0) return 1;
  if (currentBid < 5) return 0.5;
  if (currentBid < 20) return 0.5;
  if (currentBid < 40) return 1;
  return 1.5;
}

export { formatCr } from "@/lib/shared";

export function oversLabel(balls: number): string {
  const overs = Math.floor(balls / 6);
  const extra = balls % 6;
  return `${overs}.${extra}`;
}

export function inningsRunRate(runs: number, balls: number): number {
  if (balls <= 0) return 0;
  return Math.round(((runs * 6) / balls) * 10) / 10;
}

export function requiredRate(runs: number, balls: number, target: number): number {
  const remainingRuns = target - runs;
  const remainingBalls = 120 - balls;
  if (remainingBalls <= 0) return 0;
  return Math.round(((remainingRuns * 6) / remainingBalls) * 10) / 10;
}

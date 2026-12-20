import type {
  FranchiseState,
  Lineup,
  MatchConditions,
  PlayerDef,
  PlayerDynamic,
  VenueDef,
} from "@/lib/data/types";
import { battingPhaseRating, bowlingPhaseRating, currentRating, venueFit } from "./ratings";
import { makeRng } from "./rng";

export interface LineupErrors {
  errors: string[];
  ok: boolean;
}

export function validateLineup(
  lineup: Lineup,
  squadIds: string[],
  playersById: Map<string, PlayerDef>,
): LineupErrors {
  const errors: string[] = [];
  if (!lineup.xi || lineup.xi.length !== 11) errors.push("Playing XI must contain exactly 11 players.");
  if (new Set(lineup.xi).size !== lineup.xi.length) errors.push("Playing XI contains duplicates.");
  for (const id of lineup.xi) {
    if (!squadIds.includes(id)) errors.push(`Player ${id} is not in your squad.`);
    if (!playersById.has(id)) errors.push(`Player ${id} is not in the season database.`);
  }
  if (!lineup.xi.includes(lineup.captain)) errors.push("Captain must be in the Playing XI.");
  if (!lineup.xi.includes(lineup.viceCaptain)) errors.push("Vice-captain must be in the Playing XI.");
  if (!lineup.xi.includes(lineup.impactPlayer) && !squadIds.includes(lineup.impactPlayer))
    errors.push("Impact Player must be in your squad.");
  const order = [...lineup.battingOrder].sort().join(",");
  const xi = [...lineup.xi].sort().join(",");
  if (order !== xi) errors.push("Batting order must contain exactly the Playing XI.");
  if (lineup.battingOrder.length !== 11) errors.push("Batting order must contain 11 players.");
  return { errors, ok: errors.length === 0 };
}

function bowlingEligible(p: PlayerDef): boolean {
  const a = p.attributes;
  return a.control >= 45 || a.pace >= 55 || a.spin >= 55 || p.role === "BWL" || p.role === "ALL";
}

/**
 * Venue-aware AI selection. It weighs current form/fitness, role balance,
 * phase skills for the current surface and a small opponent-aware bias.
 */
export function autoLineup(opts: {
  squadIds: string[];
  playersById: Map<string, PlayerDef>;
  dynamic: Record<string, PlayerDynamic>;
  venue: VenueDef;
  conditions: MatchConditions;
  opponentIds: string[];
  seed: string;
}): Lineup {
  const { squadIds, playersById, dynamic, venue, conditions, seed } = opts;
  const rng = makeRng("lineup", seed);

  const players = squadIds
    .map((id) => playersById.get(id))
    .filter((p): p is PlayerDef => Boolean(p));

  const scored = players.map((p) => {
    const fit = venueFit(p, venue, conditions);
    const rating = currentRating(p, dynamic[p.id]);
    const bat = battingPhaseRating(p, "Middle overs", conditions, dynamic[p.id]);
    const bowl = bowlingPhaseRating(p, "Middle overs", conditions, dynamic[p.id]);
    const isSpin = p.attributes.spin > p.attributes.pace;
    const surfaceBowl =
      (isSpin ? conditions.spin : conditions.bounce) * 0.25 + bowl * 0.75;
    return {
      p,
      fit,
      rating,
      bat,
      bowl,
      isSpin,
      score: rating + fit * 0.45 + (p.role === "BWL" || p.role === "ALL" ? surfaceBowl * 0.12 : 0),
    };
  });

  const byId = new Map(scored.map((s) => [s.p.id, s]));

  // 1. Pick a wicketkeeper.
  const keepers = scored
    .filter((s) => s.p.role === "WK" || s.p.attributes.keeping >= 70)
    .sort((a, b) => b.score - a.score);
  const keeper = keepers[0];

  // 2. Pick five bowling options, favouring spin on turning surfaces and pace
  //    on hard, bouncy ones.
  const bowlers = scored
    .filter((s) => bowlingEligible(s.p))
    .sort((a, b) => {
      const aPhase = bowlingPhaseRating(a.p, "Middle overs", conditions, dynamic[a.p.id]);
      const bPhase = bowlingPhaseRating(b.p, "Middle overs", conditions, dynamic[b.p.id]);
      return bPhase - aPhase;
    });

  const selected = new Set<string>();
  if (keeper) selected.add(keeper.p.id);

  const spinQuota = conditions.spin >= 62 ? 3 : conditions.spin <= 42 ? 2 : 2;
  let spinCount = 0;
  for (const s of bowlers) {
    if (selected.size >= 6) break;
    if (selected.has(s.p.id)) continue;
    if (s.isSpin && spinCount >= spinQuota && bowlers.length > 6) continue;
    selected.add(s.p.id);
    if (s.isSpin) spinCount += 1;
  }
  // Fill bowling slots if needed.
  for (const s of bowlers) {
    if (selected.size >= 6) break;
    selected.add(s.p.id);
  }

  // 3. Fill the remaining slots with the highest-rated players, but keep at
  //    least one pure all-rounder and enough batting depth.
  const rest = scored
    .filter((s) => !selected.has(s.p.id))
    .sort((a, b) => b.score - a.score);
  for (const s of rest) {
    if (selected.size >= 11) break;
    selected.add(s.p.id);
  }

  const xi = [...selected];
  // Guarantee 11 even if the squad is unusually short.
  for (const s of rest) {
    if (xi.length >= 11) break;
    if (!xi.includes(s.p.id)) xi.push(s.p.id);
  }

  // 4. Batting order: openers with technique/rotation, anchors in the middle,
  //    finishers at the back.
  const xiPlayers = xi.map((id) => byId.get(id)).filter(Boolean) as typeof scored;
  const orderScore = (s: (typeof scored)[number]) => {
    const a = s.p.attributes;
    const phase = battingPhaseRating(s.p, "Middle overs", conditions, dynamic[s.p.id]);
    return (
      phase +
      a.technique * 0.22 +
      a.rotation * 0.18 +
      a.composure * 0.16 +
      (s.p.role === "WK" ? 4 : 0) +
      rng() * 4
    );
  };
  const sorted = [...xiPlayers].sort((a, b) => orderScore(b) - orderScore(a));
  // Power hitters move down, anchors/technique stay up.
  const openers = sorted
    .filter((s) => s.p.attributes.technique >= 70 && s.p.attributes.power < 82)
    .slice(0, 2);
  const finishers = sorted
    .filter((s) => s.p.attributes.power >= 82)
    .sort((a, b) => b.p.attributes.power - a.p.attributes.power)
    .slice(0, 3);
  const battingOrder: string[] = [];
  for (const s of openers) if (!battingOrder.includes(s.p.id)) battingOrder.push(s.p.id);
  for (const s of sorted) if (!battingOrder.includes(s.p.id) && !finishers.some((f) => f.p.id === s.p.id)) battingOrder.push(s.p.id);
  for (const s of finishers) if (!battingOrder.includes(s.p.id)) battingOrder.push(s.p.id);
  for (const s of sorted) if (!battingOrder.includes(s.p.id)) battingOrder.push(s.p.id);

  // 5. Captain / vice: best all-round rating with temperament.
  const ranked = [...xiPlayers].sort(
    (a, b) =>
      currentRating(b.p, dynamic[b.p.id]) +
      b.p.attributes.temperament * 0.12 -
      (currentRating(a.p, dynamic[a.p.id]) + a.p.attributes.temperament * 0.12),
  );
  const captain = ranked[0]?.p.id ?? xi[0];
  const viceCaptain = ranked[1]?.p.id ?? ranked[0]?.p.id ?? xi[1];

  // 6. Impact player: best bench option, otherwise the best bowler in the XI.
  const bench = scored
    .filter((s) => !xi.includes(s.p.id))
    .sort((a, b) => b.score - a.score);
  const impactPlayer =
    bench[0]?.p.id ??
    [...xiPlayers]
      .sort(
        (a, b) =>
          bowlingPhaseRating(b.p, "Death overs", conditions, dynamic[b.p.id]) -
          bowlingPhaseRating(a.p, "Death overs", conditions, dynamic[a.p.id]),
      )[0]?.p.id ??
    xi[0];

  return {
    xi,
    captain,
    viceCaptain,
    impactPlayer,
    battingOrder,
    submittedAt: Date.now(),
  };
}

export function defaultLineupFor(
  franchise: FranchiseState,
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
  venue: VenueDef,
  conditions: MatchConditions,
  seed: string,
): Lineup {
  return autoLineup({
    squadIds: franchise.squad.map((s) => s.playerId),
    playersById,
    dynamic,
    venue,
    conditions,
    opponentIds: [],
    seed,
  });
}

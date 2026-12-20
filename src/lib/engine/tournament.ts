import type {
  FranchiseState,
  MatchState,
  MatchStage,
  RoomState,
  SeasonDef,
} from "@/lib/data/types";
import { matchConditions } from "./conditions";

export interface StandingRow {
  franchiseId: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResults: number;
  points: number;
  nrr: number;
  runsFor: number;
  oversFor: number;
  runsAgainst: number;
  oversAgainst: number;
}

export function homeVenue(season: SeasonDef, franchiseId: string): string {
  const f = season.franchises.find((x) => x.id === franchiseId);
  return f?.venueId ?? season.venues[0].id;
}

export function createMatch(opts: {
  id: string;
  stage: MatchStage;
  round: number;
  homeId: string;
  awayId: string;
  venueId: string;
  season: SeasonDef;
  seed: number;
}): MatchState {
  const venue = opts.season.venues.find((v) => v.id === opts.venueId) ?? opts.season.venues[0];
  return {
    id: opts.id,
    stage: opts.stage,
    round: opts.round,
    homeId: opts.homeId,
    awayId: opts.awayId,
    venueId: venue.id,
    conditions: matchConditions(venue, `${opts.seed}:${opts.id}`),
    status: "scheduled",
    lineups: {},
  };
}

/** Ten-team round-robin: nine rounds, 45 league fixtures. */
export function createLeagueSchedule(
  season: SeasonDef,
  franchiseIds: string[],
  seed: number,
): MatchState[] {
  const ids = [...franchiseIds];
  const n = ids.length;
  const rounds = n - 1;
  let arr = [...ids];
  const matches: MatchState[] = [];

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      const homeFirst = (r + i) % 2 === 0;
      const homeId = homeFirst ? a : b;
      const awayId = homeFirst ? b : a;
      matches.push(
        createMatch({
          id: `L${r + 1}-${homeId}-${awayId}`,
          stage: "league",
          round: r + 1,
          homeId,
          awayId,
          venueId: homeVenue(season, homeId),
          season,
          seed,
        }),
      );
    }
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }
  return matches;
}

export function computeStandings(
  franchises: FranchiseState[],
  matches: MatchState[],
): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  for (const f of franchises) {
    rows.set(f.id, {
      franchiseId: f.id,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      noResults: 0,
      points: 0,
      nrr: 0,
      runsFor: 0,
      oversFor: 0,
      runsAgainst: 0,
      oversAgainst: 0,
    });
  }

  for (const m of matches) {
    if (m.stage !== "league" || !m.result) continue;
    const res = m.result.result;
    const home = rows.get(m.homeId);
    const away = rows.get(m.awayId);
    if (!home || !away) continue;

    for (const inn of m.result.innings) {
      const battingRow = rows.get(inn.battingTeamId);
      const bowlingRow = rows.get(inn.bowlingTeamId);
      const overs = inn.wickets === 10 ? 20 : inn.balls / 6;
      if (battingRow) {
        battingRow.runsFor += inn.runs;
        battingRow.oversFor += overs;
      }
      if (bowlingRow) {
        bowlingRow.runsAgainst += inn.runs;
        bowlingRow.oversAgainst += overs;
      }
    }

    const superOverDecided = Boolean(res.tied && res.superOver && res.winnerId);
    if (superOverDecided) {
      const winner = rows.get(res.winnerId!);
      const loser = rows.get(res.loserId!);
      if (winner) { winner.played += 1; winner.won += 1; winner.points += 2; }
      if (loser) { loser.played += 1; loser.lost += 1; }
    } else if (res.tied) {
      home.played += 1; home.tied += 1; home.points += 1;
      away.played += 1; away.tied += 1; away.points += 1;
    } else if (!res.winnerId) {
      home.played += 1; home.noResults += 1; home.points += 1;
      away.played += 1; away.noResults += 1; away.points += 1;
    } else {
      const winner = rows.get(res.winnerId!);
      const loser = rows.get(res.loserId!);
      if (winner) { winner.played += 1; winner.won += 1; winner.points += 2; }
      if (loser) { loser.played += 1; loser.lost += 1; }
    }
  }

  const list = [...rows.values()].map((r) => ({
    ...r,
    nrr:
      (r.oversFor > 0 ? r.runsFor / r.oversFor : 0) -
      (r.oversAgainst > 0 ? r.runsAgainst / r.oversAgainst : 0),
  }));

  list.sort(
    (a, b) =>
      b.points - a.points ||
      b.nrr - a.nrr ||
      b.won - a.won ||
      a.franchiseId.localeCompare(b.franchiseId),
  );
  return list;
}

export function leagueMatchesComplete(state: RoomState): boolean {
  const league = state.matches.filter((m) => m.stage === "league");
  return league.length >= 45 && league.every((m) => m.status === "simulated");
}

export function matchesForStage(state: RoomState, stage: MatchStage): MatchState[] {
  return state.matches.filter((m) => m.stage === stage);
}

/**
 * Creates the next playoff fixtures when the previous stage is complete.
 * Returns the newly created matches (empty if nothing is due).
 */
export function createPlayoffMatches(
  state: RoomState,
  standings: StandingRow[],
  season: SeasonDef,
): MatchState[] {
  if (standings.length < 4) return [];
  const created: MatchState[] = [];
  const has = (stage: MatchStage) => state.matches.some((m) => m.stage === stage);

  if (!has("q1") && !has("elim")) {
    const [first, second, third, fourth] = standings;
    created.push(
      createMatch({
        id: "Q1",
        stage: "q1",
        round: 10,
        homeId: first.franchiseId,
        awayId: second.franchiseId,
        venueId: homeVenue(season, first.franchiseId),
        season,
        seed: state.seed,
      }),
      createMatch({
        id: "ELIM",
        stage: "elim",
        round: 10,
        homeId: third.franchiseId,
        awayId: fourth.franchiseId,
        venueId: homeVenue(season, third.franchiseId),
        season,
        seed: state.seed,
      }),
    );
    return created;
  }

  const q1 = state.matches.find((m) => m.stage === "q1");
  const elim = state.matches.find((m) => m.stage === "elim");
  if (q1?.result && elim?.result && !has("q2")) {
    const q1Loser =
      q1.result.result.winnerId === q1.homeId ? q1.awayId : q1.homeId;
    const elimWinner = elim.result.result.winnerId ?? elim.awayId;
    created.push(
      createMatch({
        id: "Q2",
        stage: "q2",
        round: 11,
        homeId: q1Loser,
        awayId: elimWinner,
        venueId: homeVenue(season, q1Loser),
        season,
        seed: state.seed,
      }),
    );
    return created;
  }

  if (q1?.result && q1.result.result.winnerId && state.matches.some((m) => m.stage === "q2" && m.result) && !has("final")) {
    const q2 = state.matches.find((m) => m.stage === "q2")!;
    created.push(
      createMatch({
        id: "FINAL",
        stage: "final",
        round: 12,
        homeId: q1.result.result.winnerId,
        awayId: q2.result?.result.winnerId ?? q2.awayId,
        venueId: homeVenue(season, q1.result.result.winnerId),
        season,
        seed: state.seed,
      }),
    );
  }
  return created;
}

export function stageLabel(stage: MatchStage): string {
  switch (stage) {
    case "league":
      return "League stage";
    case "q1":
      return "Qualifier 1";
    case "elim":
      return "Eliminator";
    case "q2":
      return "Qualifier 2";
    case "final":
      return "Final";
  }
}

export function playoffSummary(state: RoomState): {
  stage: MatchStage | "complete";
  pending: MatchState[];
  championId?: string;
} {
  const q1 = state.matches.find((m) => m.stage === "q1");
  const elim = state.matches.find((m) => m.stage === "elim");
  const q2 = state.matches.find((m) => m.stage === "q2");
  const final = state.matches.find((m) => m.stage === "final");

  if (final?.result) return { stage: "complete", pending: [], championId: final.result.result.winnerId ?? undefined };
  if (q2?.result) {
    if (!final) return { stage: "q2", pending: [q2] };
    return { stage: "final", pending: [final] };
  }
  if (q1?.result && elim?.result) return { stage: "q2", pending: [] };
  if (q1 && elim) return { stage: "q1", pending: [q1, elim].filter((m) => !m.result) };
  return { stage: "q1", pending: [] };
}

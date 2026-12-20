import type {
  FranchiseDef,
  MatchState,
  PlayerDef,
  RoomState,
  SeasonDef,
} from "@/lib/data/types";
import { computeStandings, type StandingRow } from "@/lib/engine/tournament";

export interface TableRow extends StandingRow {
  def: FranchiseDef;
}

export function pointsTable(state: RoomState, season: SeasonDef): TableRow[] {
  return computeStandings(state.franchises, state.matches)
    .map((row) => ({
      ...row,
      def: season.franchises.find((f) => f.id === row.franchiseId)!,
    }))
    .filter((r) => r.def);
}

export interface CareerStat {
  matches: number;
  innings: number;
  runs: number;
  balls: number;
  ballsBowled: number;
  wickets: number;
  conceded: number;
  fours: number;
  sixes: number;
  dots: number;
  dismissals: number;
}

export function careerFor(state: RoomState, playerId: string): CareerStat {
  const stat: CareerStat = {
    matches: 0,
    innings: 0,
    runs: 0,
    balls: 0,
    ballsBowled: 0,
    wickets: 0,
    conceded: 0,
    fours: 0,
    sixes: 0,
    dots: 0,
    dismissals: 0,
  };
  const matchIds = new Set<string>();
  for (const m of state.matches) {
    if (!m.result) continue;
    for (const inn of m.result.innings) {
      const bat = inn.batting.find((b) => b.playerId === playerId);
      if (bat && !bat.dnb) {
        matchIds.add(m.id);
        stat.innings += 1;
        stat.runs += bat.runs;
        stat.balls += bat.balls;
        stat.fours += bat.fours;
        stat.sixes += bat.sixes;
        if (bat.out) stat.dismissals += 1;
      }
      const bowl = inn.bowling.find((b) => b.playerId === playerId);
      if (bowl) {
        matchIds.add(m.id);
        stat.ballsBowled += bowl.balls;
        stat.wickets += bowl.wickets;
        stat.conceded += bowl.runs;
        stat.dots += bowl.dots;
      }
    }
  }
  stat.matches = matchIds.size;
  return stat;
}

export interface Leader {
  player: PlayerDef;
  value: number;
  line: string;
}

export function seasonLeaders(
  state: RoomState,
  season: SeasonDef,
): {
  runs: Leader[];
  wickets: Leader[];
  strikeRate: Leader[];
  economy: Leader[];
  pom: { player: PlayerDef; count: number }[];
} {
  const careers = new Map<string, CareerStat>();
  const get = (id: string) => {
    if (!careers.has(id)) careers.set(id, careerFor(state, id));
    return careers.get(id)!;
  };

  for (const p of season.players) get(p.id);

  const runs: Leader[] = [...careers.entries()]
    .filter(([, c]) => c.runs > 0)
    .map(([id, c]) => {
      const player = season.players.find((p) => p.id === id);
      return {
        player: player!,
        value: c.runs,
        line: `${c.runs} runs @ ${c.balls ? ((c.runs / c.balls) * 100).toFixed(1) : "0.0"} SR`,
      };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const wickets: Leader[] = [...careers.entries()]
    .filter(([, c]) => c.wickets > 0)
    .map(([id, c]) => {
      const player = season.players.find((p) => p.id === id);
      return {
        player: player!,
        value: c.wickets,
        line: `${c.wickets} wickets @ ${c.wickets ? (c.conceded / c.wickets).toFixed(1) : "0.0"} avg`,
      };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const strikeRate: Leader[] = [...careers.entries()]
    .filter(([, c]) => c.runs >= 40 && c.balls >= 20)
    .map(([id, c]) => {
      const player = season.players.find((p) => p.id === id);
      return {
        player: player!,
        value: (c.runs / c.balls) * 100,
        line: `${c.runs} runs off ${c.balls} balls`,
      };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const economy: Leader[] = [...careers.entries()]
    .filter(([, c]) => c.ballsBowled >= 24 && c.wickets >= 3)
    .map(([id, c]) => {
      const player = season.players.find((p) => p.id === id);
      const overs = Math.max(c.ballsBowled / 6, 0.1);
      return {
        player: player!,
        value: c.conceded / overs,
        line: `${c.wickets} wkts at ${overs.toFixed(1)} ov · ${(c.conceded / Math.max(c.wickets, 1)).toFixed(1)} avg`,
      };
    })
    .sort((a, b) => a.value - b.value)
    .slice(0, 8);

  const pomCounts = new Map<string, number>();
  for (const m of state.matches) {
    if (!m.result) continue;
    const id = m.result.pom.playerId;
    if (id) pomCounts.set(id, (pomCounts.get(id) ?? 0) + 1);
  }
  const pom = [...pomCounts.entries()]
    .map(([id, count]) => ({
      player: season.players.find((p) => p.id === id)!,
      count,
    }))
    .filter((x) => x.player)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return { runs, wickets, strikeRate, economy, pom };
}

export function matchScoreLine(match: MatchState): string {
  if (!match.result) return "Not played";
  return match.result.innings
    .map((inn) => {
      const team = match.homeId === inn.battingTeamId ? match.homeId : match.awayId;
      return `${team.toUpperCase()} ${inn.runs}/${inn.wickets} (${Math.floor(inn.balls / 6)}.${
        inn.balls % 6
      })`;
    })
    .join(" · ");
}

export function franchiseLastResults(
  state: RoomState,
  franchiseId: string,
): { match: MatchState; won: boolean }[] {
  return state.matches
    .filter(
      (m) =>
        m.result &&
        (m.homeId === franchiseId || m.awayId === franchiseId) &&
        m.stage === "league",
    )
    .slice(-6)
    .reverse()
    .map((m) => ({
      match: m,
      won: m.result?.result.winnerId === franchiseId,
    }));
}

export function franchisePomCount(state: RoomState, franchiseId: string): number {
  let n = 0;
  for (const m of state.matches) {
    if (m.result && m.result.pom.teamId === franchiseId) n += 1;
  }
  return n;
}

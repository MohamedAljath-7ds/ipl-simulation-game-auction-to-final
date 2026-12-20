import type {
  FranchiseState,
  InningsBatter,
  InningsBowler,
  InningsState,
  Lineup,
  MatchConditions,
  MatchResult,
  MatchState,
  Partnership,
  PhaseScore,
  PlayerDef,
  PlayerDynamic,
  SeasonDef,
  VenueDef,
} from "@/lib/data/types";
import {
  battingPhaseRating,
  bowlingPhaseRating,
  oversLabel,
  phaseForOver,
  requiredRate,
  venueFit,
} from "./ratings";
import { clamp, makeRng, normal } from "./rng";

interface BatStat extends InningsBatter {
  dnb: boolean;
}

interface PairState {
  ids: [string, string];
  runs: number;
  balls: number;
}

interface InningsOptions {
  battingTeamId: string;
  bowlingTeamId: string;
  battingOrder: string[];
  bowlingOrder: string[];
  playersById: Map<string, PlayerDef>;
  dynamic: Record<string, PlayerDynamic>;
  conditions: MatchConditions;
  venue: VenueDef;
  target?: number;
  rng: () => number;
  maxBalls?: number;
  maxWickets?: number;
  isSuperOver?: boolean;
}

function buildBowlingPool(
  bowlingOrder: string[],
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
  conditions: MatchConditions,
  count: number,
): string[] {
  const scored = bowlingOrder
    .map((id) => {
      const p = playersById.get(id);
      if (!p) return { id, rating: 0 };
      return {
        id,
        rating: bowlingPhaseRating(p, "Middle overs", conditions, dynamic[p.id]),
      };
    })
    .sort((a, b) => b.rating - a.rating);
  return scored.slice(0, count).map((x) => x.id);
}

function phaseIndex(over: number): number {
  if (over < 6) return 0;
  if (over < 15) return 1;
  return 2;
}

function playInnings(opts: InningsOptions): InningsState {
  const {
    battingTeamId,
    bowlingTeamId,
    battingOrder,
    bowlingOrder,
    playersById,
    dynamic,
    conditions,
    venue,
    target,
    rng,
  } = opts;
  const maxBalls = opts.maxBalls ?? 120;
  const maxWickets = opts.maxWickets ?? 10;
  const isSuperOver = opts.isSuperOver ?? false;

  const batting: BatStat[] = battingOrder.map((id, i) => {
    const p = playersById.get(id);
    return {
      playerId: id,
      name: p?.name ?? id,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
      dismissal: "",
      order: i + 1,
      dnb: true,
    };
  });

  const bowlingPool = buildBowlingPool(
    bowlingOrder,
    playersById,
    dynamic,
    conditions,
    isSuperOver ? 4 : 6,
  );
  const bowlingStats = new Map<string, InningsBowler>();
  for (const id of bowlingPool) {
    const p = playersById.get(id);
    bowlingStats.set(id, {
      playerId: id,
      name: p?.name ?? id,
      balls: 0,
      maidens: 0,
      runs: 0,
      wickets: 0,
      dots: 0,
    });
  }

  let runs = 0;
  let wickets = 0;
  let balls = 0;
  let extras = 0;
  let striker = 0;
  let nonStriker = 1;
  let nextBatter = 2;
  let currentBowler: string | null = null;
  let lastBowler: string | null = null;
  let overRuns = 0;
  let overWickets = 0;
  let pairOpen = true;

  const fow: InningsState["fow"] = [];
  const partnerships: Partnership[] = [];
  const timeline: InningsState["timeline"] = [];
  const phaseScores: PhaseScore[] = [
    { phase: "Powerplay", overs: "1-6", runs: 0, wickets: 0 },
    { phase: "Middle overs", overs: "7-15", runs: 0, wickets: 0 },
    { phase: "Death overs", overs: "16-20", runs: 0, wickets: 0 },
  ];

  let pair: PairState = {
    ids: [battingOrder[0], battingOrder[1]],
    runs: 0,
    balls: 0,
  };

  const syncPair = () => {
    pair.ids = [battingOrder[striker], battingOrder[nonStriker]];
  };

  const addPhase = (r: number, w: number) => {
    const idx = phaseIndex(Math.floor(balls / 6));
    phaseScores[idx].runs += r;
    phaseScores[idx].wickets += w;
  };

  const chooseBowler = (): string => {
    const maxBowlerBalls = isSuperOver ? 6 : 24;
    let candidates = bowlingPool.filter(
      (id) => (bowlingStats.get(id)?.balls ?? 999) < maxBowlerBalls && id !== lastBowler,
    );
    if (!candidates.length) {
      candidates = bowlingPool.filter((id) => (bowlingStats.get(id)?.balls ?? 999) < maxBowlerBalls);
    }
    if (!candidates.length) candidates = bowlingPool.slice(0, 1);

    const phase = phaseForOver(Math.floor(balls / 6));
    const weights = candidates.map((id) => {
      const p = playersById.get(id);
      const rating = p ? bowlingPhaseRating(p, phase, conditions, dynamic[p.id]) : 50;
      return Math.exp((rating - 55) / 9) + 0.3;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = rng() * total;
    for (let i = 0; i < candidates.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return candidates[i];
    }
    return candidates[candidates.length - 1];
  };

  const dismissalText = (bowlerId: string): string => {
    const bowlerName = playersById.get(bowlerId)?.name ?? bowlerId;
    const fielders = bowlingOrder.filter((id) => id !== bowlerId);
    const fielderName = playersById.get(fielders[Math.floor(rng() * fielders.length)])?.name ?? "fielder";
    const keeperId = bowlingOrder.find((id) => playersById.get(id)?.role === "WK") ?? fielders[0];
    const keeperName = playersById.get(keeperId)?.name ?? fielderName;
    const roll = rng();
    if (roll < 0.42) return `c ${fielderName} b ${bowlerName}`;
    if (roll < 0.57) return `b ${bowlerName}`;
    if (roll < 0.7) return `lbw b ${bowlerName}`;
    if (roll < 0.85) return `run out (${fielderName})`;
    if (roll < 0.93) return `st ${keeperName} b ${bowlerName}`;
    return `c & b ${bowlerName}`;
  };

  while (balls < maxBalls && wickets < maxWickets) {
    if (balls % 6 === 0 && currentBowler === null) {
      currentBowler = chooseBowler();
      overRuns = 0;
      overWickets = 0;
    }
    const bowlerId = currentBowler;
    if (!bowlerId) break;
    const bowlerStat = bowlingStats.get(bowlerId);
    if (!bowlerStat) break;
    const batterStat = batting[striker];
    const batter = playersById.get(batterStat.playerId);
    const bowler = playersById.get(bowlerId);
    if (!batter || !bowler) break;

    const phase = phaseForOver(Math.floor(balls / 6));
    const batRating = battingPhaseRating(batter, phase, conditions, dynamic[batter.id]);
    const bowlRating = bowlingPhaseRating(bowler, phase, conditions, dynamic[bowler.id]);
    const a = batter.attributes;
    const b = bowler.attributes;
    const matchup =
      (a.technique - b.control) * 0.22 +
      (a.power - (b.pace + b.bounce) / 2) * 0.16 +
      (a.rotation - b.variation) * 0.14 +
      venueFit(batter, venue, conditions) * 0.12;
    const edge = clamp((batRating - bowlRating) * 0.55 + matchup + normal(rng) * 8, -30, 30);

    const batCond = (conditions.batting - 60) / 100;
    const boundarySize = (70 - conditions.boundarySquare) / 100;
    const dew = (conditions.dew - 50) / 200;
    const phaseBoundary = phase === "Death overs" ? 0.028 : phase === "Powerplay" ? 0.012 : 0;

    let reqPressure = 0;
    if (target) {
      reqPressure = clamp((requiredRate(runs, balls, target) - 8) / 8, -0.6, 1);
    }

    const pWicket = clamp(
      0.052 * (1 - edge / 75) * (phase === "Death overs" ? 1.06 : 1) * (1 - batCond * 0.18) +
        reqPressure * 0.008,
      0.018,
      0.11,
    );
    const pDot = clamp(
      0.405 - edge / 380 - batCond * 0.06 - boundarySize * 0.05 + reqPressure * 0.02,
      0.12,
      0.62,
    );
    const pOne = 0.29;
    const pTwo = 0.085;
    const pThree = 0.022;
    const pFour = clamp(
      0.075 + boundarySize * 0.1 + edge / 520 + batCond * 0.05 + phaseBoundary + reqPressure * 0.022,
      0.02,
      0.2,
    );
    const pSix = clamp(
      0.034 + boundarySize * 0.06 + edge / 620 + batCond * 0.03 + phaseBoundary * 0.7 + reqPressure * 0.015,
      0.01,
      0.13,
    );
    const total = pWicket + pDot + pOne + pTwo + pThree + pFour + pSix + 0.012;
    let roll = rng() * total;
    const subtract = (p: number) => {
      roll -= p;
      return roll <= 0;
    };

    // Extra deliveries: wides and no-balls do not count as a legal ball.
    if (subtract(0.006)) {
      runs += 1;
      extras += 1;
      pair.runs += 1;
      overRuns += 1;
      bowlerStat.runs += 1;
      addPhase(1, 0);
      continue;
    }
    if (subtract(0.006)) {
      runs += 1;
      extras += 1;
      pair.runs += 1;
      overRuns += 1;
      bowlerStat.runs += 1;
      addPhase(1, 0);
      const shotRoll = rng();
      let shot = 0;
      if (shotRoll < 0.08) shot = 4;
      else if (shotRoll < 0.14) shot = 6;
      else if (shotRoll < 0.3) shot = 1;
      else if (shotRoll < 0.36) shot = 2;
      if (shot > 0) {
        runs += shot;
        pair.runs += shot;
        overRuns += shot;
        batterStat.runs += shot;
        bowlerStat.runs += shot;
        if (shot === 4) batterStat.fours += 1;
        if (shot === 6) batterStat.sixes += 1;
        addPhase(shot, 0);
      }
      continue;
    }

    // Legal delivery
    balls += 1;
    pair.balls += 1;
    batterStat.balls += 1;
    batterStat.dnb = false;
    bowlerStat.balls += 1;

    if (subtract(pWicket)) {
      wickets += 1;
      overWickets += 1;
      batterStat.out = true;
      batterStat.dismissal = dismissalText(bowlerId);
      bowlerStat.wickets += 1;
      fow.push({
        wicket: wickets,
        runs,
        over: oversLabel(balls),
        playerId: batterStat.playerId,
        name: batterStat.name,
      });
      addPhase(0, 1);
      partnerships.push({ playerIds: [...pair.ids], runs: pair.runs, balls: pair.balls, ended: true });
      pairOpen = false;

      if (nextBatter < battingOrder.length && wickets < maxWickets) {
        striker = nextBatter;
        nextBatter += 1;
        pair = { ids: [battingOrder[striker], battingOrder[nonStriker]], runs: 0, balls: 0 };
        pairOpen = true;
      } else {
        break;
      }
    } else if (subtract(pDot)) {
      bowlerStat.dots += 1;
    } else if (subtract(pOne)) {
      runs += 1;
      batterStat.runs += 1;
      pair.runs += 1;
      overRuns += 1;
      bowlerStat.runs += 1;
      addPhase(1, 0);
      [striker, nonStriker] = [nonStriker, striker];
      syncPair();
    } else if (subtract(pTwo)) {
      runs += 2;
      batterStat.runs += 2;
      pair.runs += 2;
      overRuns += 2;
      bowlerStat.runs += 2;
      addPhase(2, 0);
    } else if (subtract(pThree)) {
      runs += 3;
      batterStat.runs += 3;
      pair.runs += 3;
      overRuns += 3;
      bowlerStat.runs += 3;
      addPhase(3, 0);
      [striker, nonStriker] = [nonStriker, striker];
      syncPair();
    } else if (subtract(pFour)) {
      runs += 4;
      batterStat.runs += 4;
      batterStat.fours += 1;
      pair.runs += 4;
      overRuns += 4;
      bowlerStat.runs += 4;
      addPhase(4, 0);
    } else if (subtract(pSix)) {
      runs += 6;
      batterStat.runs += 6;
      batterStat.sixes += 1;
      pair.runs += 6;
      overRuns += 6;
      bowlerStat.runs += 6;
      addPhase(6, 0);
    } else {
      const n = 1 + Math.floor(rng() * 3);
      runs += n;
      extras += n;
      pair.runs += n;
      overRuns += n;
      addPhase(n, 0);
    }

    if (target && runs >= target) break;

    if (balls % 6 === 0) {
      timeline.push({
        over: balls / 6,
        text: `Over ${balls / 6}: ${overRuns} run${overRuns === 1 ? "" : "s"}${
          overWickets ? `, ${overWickets} wicket${overWickets === 1 ? "" : "s"}` : ""
        }`,
        runs: overRuns,
        wicket: overWickets > 0,
      });
      [striker, nonStriker] = [nonStriker, striker];
      syncPair();
      lastBowler = currentBowler;
      currentBowler = null;
    }
  }

  if (balls > 0 && balls % 6 !== 0) {
    timeline.push({
      over: Math.floor(balls / 6) + 1,
      text: `Over ${Math.floor(balls / 6) + 1} (incomplete): ${overRuns} runs`,
      runs: overRuns,
      wicket: overWickets > 0,
    });
  }

  if (pairOpen) {
    partnerships.push({
      playerIds: [...pair.ids],
      runs: pair.runs,
      balls: pair.balls,
      ended: false,
    });
  }

  const battingCard: InningsBatter[] = batting.map((b) => ({
    playerId: b.playerId,
    name: b.name,
    runs: b.runs,
    balls: b.balls,
    fours: b.fours,
    sixes: b.sixes,
    out: b.out,
    dismissal: b.dnb ? "did not bat" : b.out ? b.dismissal : "not out",
    order: b.order,
    dnb: b.dnb,
  }));

  const bowlingCard: InningsBowler[] = [...bowlingStats.values()]
    .filter((b) => b.balls > 0)
    .map((b) => ({ ...b }));

  const topBatters = [...batting]
    .filter((b) => b.runs > 0)
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 2)
    .map((b) => `${b.name} ${b.runs} (${b.balls})`);
  const topBowlers = [...bowlingStats.values()]
    .filter((b) => b.balls > 0)
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
    .slice(0, 2)
    .map((b) => `${b.name} ${b.wickets}/${b.runs} (${oversLabel(b.balls)})`);

  return {
    battingTeamId,
    bowlingTeamId,
    runs,
    wickets,
    balls,
    target,
    batting: battingCard,
    bowling: bowlingCard,
    extras,
    fow,
    partnerships,
    phaseScores,
    topPerformers: { batting: topBatters, bowling: topBowlers },
    timeline,
  };
}

function pickToss(
  rng: () => number,
  homeId: string,
  awayId: string,
  homeLineup: Lineup,
  awayLineup: Lineup,
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
  conditions: MatchConditions,
) {
  const winnerId = rng() < 0.5 ? homeId : awayId;
  const winnerLineup = winnerId === homeId ? homeLineup : awayLineup;
  const loserLineup = winnerId === homeId ? awayLineup : homeLineup;

  const battingStrength = (lineup: Lineup) => {
    const order = lineup.battingOrder.slice(0, 6);
    let total = 0;
    for (const id of order) {
      const p = playersById.get(id);
      if (p) total += battingPhaseRating(p, "Middle overs", conditions, dynamic[p.id]);
    }
    return total / Math.max(order.length, 1);
  };
  const bowlingStrength = (lineup: Lineup) => {
    const pool = buildBowlingPool(lineup.xi, playersById, dynamic, conditions, 5);
    let total = 0;
    for (const id of pool) {
      const p = playersById.get(id);
      if (p) total += bowlingPhaseRating(p, "Death overs", conditions, dynamic[p.id]);
    }
    return total / Math.max(pool.length, 1);
  };

  const bat = battingStrength(winnerLineup);
  const bowl = bowlingStrength(loserLineup);
  const conditionsBias = (conditions.batting - 55) / 18;
  const decideBat = bat + conditionsBias * 6 > bowl + 2 || rng() < 0.42;

  return {
    winnerId,
    decision: decideBat ? "elects to bat" : "elects to bowl",
    batFirstId: decideBat ? winnerId : winnerId === homeId ? awayId : homeId,
  };
}

function playerOfTheMatch(
  innings: InningsState[],
  winnerId: string,
  playersById: Map<string, PlayerDef>,
): { playerId: string; name: string; teamId: string; line: string } {
  const merged = new Map<
    string,
    { id: string; teamId: string; score: number; runs: number; balls: number; wickets: number; conceded: number }
  >();

  for (const inn of innings) {
    for (const b of inn.batting) {
      if (b.dnb) continue;
      const existing = merged.get(b.playerId);
      if (existing) {
        existing.score += b.runs * 1.15 + (b.runs >= 40 ? 8 : 0);
        existing.runs += b.runs;
        existing.balls += b.balls;
      } else {
        merged.set(b.playerId, {
          id: b.playerId,
          teamId: inn.battingTeamId,
          score: b.runs * 1.15 + (b.runs >= 40 ? 8 : 0),
          runs: b.runs,
          balls: b.balls,
          wickets: 0,
          conceded: 0,
        });
      }
    }
    for (const b of inn.bowling) {
      const existing = merged.get(b.playerId);
      const score = b.wickets * 15 + b.dots * 0.35 - b.runs * 0.08 + (b.wickets >= 3 ? 8 : 0);
      if (existing) {
        existing.score += score;
        existing.wickets += b.wickets;
        existing.conceded += b.runs;
      } else {
        merged.set(b.playerId, {
          id: b.playerId,
          teamId: inn.bowlingTeamId,
          score,
          runs: 0,
          balls: b.balls,
          wickets: b.wickets,
          conceded: b.runs,
        });
      }
    }
  }

  const scored = [...merged.values()]
    .map((c) => ({ ...c, score: c.score + (c.teamId === winnerId ? 7 : 0) }))
    .sort((a, b) => b.score - a.score);
  const best = scored[0];
  if (!best) return { playerId: "", name: "—", teamId: winnerId, line: "—" };

  const bits: string[] = [];
  if (best.runs > 0) bits.push(`${best.runs} runs off ${best.balls} balls`);
  if (best.wickets > 0) bits.push(`${best.wickets}/${best.conceded}`);
  return {
    playerId: best.id,
    name: playersById.get(best.id)?.name ?? best.id,
    teamId: best.teamId,
    line: bits.join(" & ") || "Matched performance",
  };
}

export function simulateMatch(opts: {
  match: MatchState;
  home: FranchiseState;
  away: FranchiseState;
  homeLineup: Lineup;
  awayLineup: Lineup;
  playersById: Map<string, PlayerDef>;
  dynamic: Record<string, PlayerDynamic>;
  season: SeasonDef;
  venue: VenueDef;
}): MatchResult {
  const { match, home, away, homeLineup, awayLineup, playersById, dynamic, venue } = opts;

  const rng = makeRng("match", match.id, opts.season.year, match.homeId, match.awayId);
  const toss = pickToss(
    rng,
    home.id,
    away.id,
    homeLineup,
    awayLineup,
    playersById,
    dynamic,
    match.conditions,
  );

  const firstBatsHome = toss.batFirstId === home.id;
  const firstBattingLineup = firstBatsHome ? homeLineup : awayLineup;
  const firstBowlingLineup = firstBatsHome ? awayLineup : homeLineup;
  const secondBattingLineup = firstBatsHome ? awayLineup : homeLineup;
  const secondBowlingLineup = firstBatsHome ? homeLineup : awayLineup;

  const firstInnings = playInnings({
    battingTeamId: toss.batFirstId,
    bowlingTeamId: toss.batFirstId === home.id ? away.id : home.id,
    battingOrder: firstBattingLineup.battingOrder,
    bowlingOrder: firstBowlingLineup.xi,
    playersById,
    dynamic,
    conditions: match.conditions,
    venue,
    rng,
  });

  const secondInnings = playInnings({
    battingTeamId: toss.batFirstId === home.id ? away.id : home.id,
    bowlingTeamId: toss.batFirstId,
    battingOrder: secondBattingLineup.battingOrder,
    bowlingOrder: secondBowlingLineup.xi,
    playersById,
    dynamic,
    conditions: match.conditions,
    venue,
    target: firstInnings.runs + 1,
    rng,
  });

  const innings = [firstInnings, secondInnings];
  let winnerId: string | null = null;
  let loserId: string | null = null;
  let margin = "";
  let tied = false;
  let superOver: MatchResult["result"]["superOver"] = undefined;

  if (firstInnings.runs > secondInnings.runs) {
    winnerId = firstInnings.battingTeamId;
    loserId = secondInnings.battingTeamId;
    margin = `won by ${firstInnings.runs - secondInnings.runs} runs`;
  } else if (secondInnings.runs > firstInnings.runs) {
    winnerId = secondInnings.battingTeamId;
    loserId = firstInnings.battingTeamId;
    margin = `won by ${10 - secondInnings.wickets} wicket${10 - secondInnings.wickets === 1 ? "" : "s"}`;
  } else {
    tied = true;
    const superRng = makeRng("superover", match.id, firstInnings.runs);
    const soScores: number[] = [];
    let soWinner: string | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const soA = playInnings({
        battingTeamId: toss.batFirstId,
        bowlingTeamId: toss.batFirstId === home.id ? away.id : home.id,
        battingOrder: firstBattingLineup.battingOrder.slice(0, 3),
        bowlingOrder: firstBowlingLineup.xi.slice(0, 4),
        playersById,
        dynamic,
        conditions: match.conditions,
        venue,
        rng: superRng,
        maxBalls: 6,
        maxWickets: 2,
        isSuperOver: true,
      });
      const soB = playInnings({
        battingTeamId: toss.batFirstId === home.id ? away.id : home.id,
        bowlingTeamId: toss.batFirstId,
        battingOrder: secondBattingLineup.battingOrder.slice(0, 3),
        bowlingOrder: secondBowlingLineup.xi.slice(0, 4),
        playersById,
        dynamic,
        conditions: match.conditions,
        venue,
        target: soA.runs + 1,
        rng: superRng,
        maxBalls: 6,
        maxWickets: 2,
        isSuperOver: true,
      });
      soScores.push(soA.runs, soB.runs);
      if (soA.runs > soB.runs) {
        soWinner = soA.battingTeamId;
        break;
      }
      if (soB.runs > soA.runs) {
        soWinner = soB.battingTeamId;
        break;
      }
      if (attempt === 2) {
        soWinner =
          superRng() < 0.5 ? (toss.batFirstId === home.id ? home.id : away.id) : toss.batFirstId === home.id ? away.id : home.id;
      }
    }
    winnerId = soWinner;
    loserId =
      winnerId === firstInnings.battingTeamId ? secondInnings.battingTeamId : firstInnings.battingTeamId;
    margin = "won the Super Over";
    superOver = {
      scores: soScores,
      winnerId: soWinner as string,
      detail: soScores.length
        ? `Super Over: ${soScores[0]} – ${soScores[1]}${
            soScores.length > 2 ? `, replay ${soScores[2]} – ${soScores[3]}` : ""
          }`
        : "Super Over",
    };
  }

  const pom = playerOfTheMatch(innings, winnerId ?? home.id, playersById);

  const timeline = innings.flatMap((inn, idx) =>
    inn.timeline.map((t) => ({
      ...t,
      text: `${idx === 0 ? "1st inns" : "2nd inns"} — ${t.text}`,
    })),
  );

  return {
    matchId: match.id,
    venueId: match.venueId,
    conditions: match.conditions,
    toss: { winnerId: toss.winnerId, decision: toss.decision },
    innings,
    result: { winnerId, loserId, margin, tied, superOver },
    pom,
    timeline,
    simulatedAt: Date.now(),
  };
}

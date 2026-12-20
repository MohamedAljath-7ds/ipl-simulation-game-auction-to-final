import type {
  FranchiseState,
  Lineup,
  MatchResult,
  MatchState,
  PlayerDef,
  RoomState,
  SeasonDef,
} from "@/lib/data/types";
import {
  advanceAuction,
  ensureMinimumSquads,
  fastForwardAuction,
  finalizeRetention,
  placeBid,
  skipCurrentLot,
  startAuction,
  submitRetention,
} from "./auction";
import { autoLineup, defaultLineupFor, validateLineup } from "./lineup";
import { simulateMatch } from "./simulation";
import {
  computeStandings,
  createLeagueSchedule,
  createPlayoffMatches,
} from "./tournament";
import { clamp, hashString } from "./rng";

export function addFeed(state: RoomState, kind: string, message: string): void {
  state.feed.unshift({ id: state.nextFeedId, kind, message, ts: Date.now() });
  state.nextFeedId += 1;
  state.feed = state.feed.slice(0, 80);
}

export function playerMap(season: SeasonDef): Map<string, PlayerDef> {
  return new Map(season.players.map((p) => [p.id, p]));
}

export function createRoom(opts: {
  code: string;
  season: SeasonDef;
  ownerName: string;
  franchiseId: string;
  token: string;
}): RoomState {
  const seed = hashString(`${opts.code}:${Date.now()}`);
  const franchises: FranchiseState[] = opts.season.franchises.map((def) => ({
    id: def.id,
    isAI: true,
    strategy: def.strategy,
    retained: [],
    squad: [],
    spent: 0,
  }));
  const owner = franchises.find((f) => f.id === opts.franchiseId);
  if (!owner) throw new Error("Unknown franchise");
  owner.isAI = false;
  owner.ownerName = opts.ownerName;
  owner.ownerToken = opts.token;
  owner.strategy = "human";

  const state: RoomState = {
    version: 1,
    code: opts.code,
    seasonYear: opts.season.year,
    mode: "fantasy",
    seed,
    hostToken: opts.token,
    status: "lobby",
    createdAt: Date.now(),
    franchises,
    dynamicPlayers: {},
    retention: { submitted: {}, auto: false },
    auction: null,
    matches: [],
    round: 1,
    stage: "league",
    feed: [],
    nextFeedId: 1,
  };

  for (const p of opts.season.players) {
    state.dynamicPlayers[p.id] = {
      form: p.form,
      fitness: p.fitness,
      runs: 0,
      balls: 0,
      wickets: 0,
      matches: 0,
    };
  }

  const def = opts.season.franchises.find((f) => f.id === opts.franchiseId);
  addFeed(state, "system", `Room ${opts.code} created for IPL ${opts.season.year}. ${opts.ownerName} owns ${def?.short}.`);
  return state;
}

export function joinRoom(
  state: RoomState,
  season: SeasonDef,
  name: string,
  franchiseId: string,
): { ok: boolean; token?: string; error?: string } {
  if (state.status !== "lobby")
    return { ok: false, error: "This room has already started. New owners cannot join." };
  const f = state.franchises.find((x) => x.id === franchiseId);
  const def = season.franchises.find((x) => x.id === franchiseId);
  if (!f || !def) return { ok: false, error: "Unknown franchise." };
  if (!f.isAI) return { ok: false, error: "That franchise is already owned by another player." };
  const token = crypto.randomUUID();
  f.isAI = false;
  f.ownerName = name.slice(0, 40);
  f.ownerToken = token;
  f.strategy = "human";
  addFeed(state, "join", `${name} joined as ${def.short}.`);
  return { ok: true, token };
}

function ensureLineups(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  match: MatchState,
  forSimulation: boolean,
): string[] {
  const feed: string[] = [];
  const home = state.franchises.find((f) => f.id === match.homeId);
  const away = state.franchises.find((f) => f.id === match.awayId);
  if (!home || !away) return feed;
  const venue = season.venues.find((v) => v.id === match.venueId) ?? season.venues[0];

  const pairs: [FranchiseState, FranchiseState][] = [
    [home, away],
    [away, home],
  ];
  for (const [f, opponent] of pairs) {
    if (match.lineups[f.id]) continue;
    if (f.isAI) {
      match.lineups[f.id] = autoLineup({
        squadIds: f.squad.map((s) => s.playerId),
        playersById,
        dynamic: state.dynamicPlayers,
        venue,
        conditions: match.conditions,
        opponentIds: opponent.squad.map((s) => s.playerId),
        seed: `${state.code}:${match.id}:${f.id}`,
      });
    } else if (forSimulation) {
      match.lineups[f.id] = defaultLineupFor(
        f,
        playersById,
        state.dynamicPlayers,
        venue,
        match.conditions,
        `${state.code}:${match.id}:${f.id}`,
      );
      addFeed(
        state,
        "auto-lineup",
        `${f.ownerName ?? f.id}: no lineup was submitted, so the best-available XI was auto-selected.`,
      );
    }
  }
  if (match.lineups[home.id] && match.lineups[away.id]) match.status = "lineups";
  return feed;
}

function updateDynamics(
  state: RoomState,
  result: MatchResult,
  home: FranchiseState,
  away: FranchiseState,
  match: MatchState,
): void {
  const stats = new Map<
    string,
    { runs: number; balls: number; wickets: number; conceded: number }
  >();
  for (const f of [home, away]) {
    const lineup = match.lineups[f.id];
    if (!lineup) continue;
    for (const id of lineup.xi) {
      stats.set(id, { runs: 0, balls: 0, wickets: 0, conceded: 0 });
    }
  }
  for (const inn of result.innings) {
    for (const b of inn.batting) {
      if (b.dnb) continue;
      const s = stats.get(b.playerId);
      if (s) {
        s.runs += b.runs;
        s.balls += b.balls;
      }
    }
    for (const b of inn.bowling) {
      const s = stats.get(b.playerId);
      if (s) {
        s.wickets += b.wickets;
        s.conceded += b.runs;
      }
    }
  }
  for (const [id, s] of stats) {
    const dyn = state.dynamicPlayers[id];
    if (!dyn) continue;
    dyn.matches += 1;
    dyn.runs += s.runs;
    dyn.balls += s.balls;
    dyn.wickets += s.wickets;
    const score = (s.runs / Math.max(s.balls, 1)) * 8 + s.wickets * 4;
    dyn.form = clamp(dyn.form + clamp((score - 6) * 0.4, -6, 6), 25, 90);
    dyn.fitness = clamp(dyn.fitness - 4, 55, 100);
  }
  for (const f of [home, away]) {
    const lineup = match.lineups[f.id];
    if (!lineup) continue;
    for (const s of f.squad) {
      if (lineup.xi.includes(s.playerId)) continue;
      const dyn = state.dynamicPlayers[s.playerId];
      if (dyn) dyn.fitness = clamp(dyn.fitness + 3, 55, 100);
    }
  }
}

function simulateOneMatch(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  match: MatchState,
): string[] {
  const feed = ensureLineups(state, season, playersById, match, true);
  const home = state.franchises.find((f) => f.id === match.homeId);
  const away = state.franchises.find((f) => f.id === match.awayId);
  if (!home || !away) return feed;
  const homeLineup = match.lineups[home.id];
  const awayLineup = match.lineups[away.id];
  if (!homeLineup || !awayLineup) return feed;
  const venue = season.venues.find((v) => v.id === match.venueId) ?? season.venues[0];

  const result = simulateMatch({
    match,
    home,
    away,
    homeLineup,
    awayLineup,
    playersById,
    dynamic: state.dynamicPlayers,
    season,
    venue,
  });
  match.result = result;
  match.status = "simulated";
  match.lineupSubmitted = { [home.id]: true, [away.id]: true };
  updateDynamics(state, result, home, away, match);

  const homeDef = season.franchises.find((f) => f.id === home.id);
  const awayDef = season.franchises.find((f) => f.id === away.id);
  const winnerDef = season.franchises.find(
    (f) => f.id === result.result.winnerId,
  );
  const scoreLine = result.innings
    .map((i) => {
      const team = season.franchises.find((f) => f.id === i.battingTeamId);
      return `${team?.short ?? i.battingTeamId} ${i.runs}/${i.wickets} (${i.balls / 6})`;
    })
    .join(" & ");
  addFeed(
    state,
    "result",
    `${homeDef?.short ?? home.id} vs ${awayDef?.short ?? away.id} at ${venue.city}: ${scoreLine}. ${
      winnerDef?.short ?? "—"
    } ${result.result.margin}.`,
  );
  return feed;
}

export function updatePlayoffState(state: RoomState, season: SeasonDef): void {
  const standings = computeStandings(
    state.franchises,
    state.matches.filter((m) => m.stage === "league"),
  );

  for (let i = 0; i < 4; i++) {
    const created = createPlayoffMatches(state, standings, season);
    if (created.length) {
      state.matches.push(...created);
      addFeed(
        state,
        "playoff",
        `Playoff fixture created: ${created.map((m) => m.id).join(", ")}`,
      );
    }

    const q1 = state.matches.find((m) => m.stage === "q1");
    const elim = state.matches.find((m) => m.stage === "elim");
    const q2 = state.matches.find((m) => m.stage === "q2");
    const final = state.matches.find((m) => m.stage === "final");

    if (final?.result) {
      state.status = "complete";
      state.stage = "complete";
      state.championId = final.result.result.winnerId ?? undefined;
      addFeed(
        state,
        "champion",
        `${state.championId?.toUpperCase() ?? "Champion"} won the IPL ${season.year} final!`,
      );
      return;
    }
    if (!q1 || !elim) {
      state.status = "playoffs";
      state.stage = "q1";
      return;
    }
    if (!q1.result || !elim.result) {
      state.status = "playoffs";
      state.stage = "q1";
      return;
    }
    if (!q2) {
      state.status = "playoffs";
      state.stage = "q2";
      return;
    }
    if (!q2.result) {
      state.status = "playoffs";
      state.stage = "q2";
      return;
    }
    if (!final) {
      state.status = "final";
      state.stage = "final";
      return;
    }
    state.status = "final";
    state.stage = "final";
    return;
  }
}

export function simulateCurrentRound(
  state: RoomState,
  season: SeasonDef,
): { ok: boolean; error?: string; feed?: string[] } {
  if (state.status !== "league")
    return { ok: false, error: "The league stage is not active." };
  const playersById = playerMap(season);
  const roundMatches = state.matches.filter(
    (m) =>
      m.stage === "league" &&
      m.round === state.round &&
      m.status !== "simulated",
  );

  if (!roundMatches.length) {
    const league = state.matches.filter((m) => m.stage === "league");
    if (league.length && league.every((m) => m.status === "simulated")) {
      updatePlayoffState(state, season);
      return { ok: true, feed: ["League stage complete. Playoff fixtures created."] };
    }
    return { ok: false, error: "No fixtures in this round." };
  }

  const feed: string[] = [];
  for (const dyn of Object.values(state.dynamicPlayers)) {
    dyn.fitness = clamp(dyn.fitness + 3, 55, 100);
  }

  for (const m of roundMatches) {
    feed.push(...simulateOneMatch(state, season, playersById, m));
  }

  const league = state.matches.filter((m) => m.stage === "league");
  if (league.every((m) => m.status === "simulated")) {
    updatePlayoffState(state, season);
    feed.push("All league fixtures complete. Playoffs are ready.");
  } else {
    state.round += 1;
  }
  return { ok: true, feed };
}

export function simulateCurrentPlayoff(
  state: RoomState,
  season: SeasonDef,
): { ok: boolean; error?: string; feed?: string[] } {
  if (state.status !== "playoffs" && state.status !== "final")
    return { ok: false, error: "No playoff match is active." };
  const playersById = playerMap(season);
  let targets: MatchState[] = [];
  if (state.stage === "q1") {
    targets = state.matches.filter(
      (m) => (m.stage === "q1" || m.stage === "elim") && m.status !== "simulated",
    );
  } else if (state.stage === "q2") {
    targets = state.matches.filter((m) => m.stage === "q2" && m.status !== "simulated");
  } else if (state.stage === "final") {
    targets = state.matches.filter((m) => m.stage === "final" && m.status !== "simulated");
  }

  if (!targets.length) {
    updatePlayoffState(state, season);
    return { ok: true, feed: ["No pending playoff fixtures."] };
  }

  const feed: string[] = [];
  for (const m of targets) {
    feed.push(...simulateOneMatch(state, season, playersById, m));
  }
  updatePlayoffState(state, season);
  return { ok: true, feed };
}

export function advanceRoom(state: RoomState, season: SeasonDef): string[] {
  const feed: string[] = [];
  const playersById = playerMap(season);
  if (state.status === "auction") {
    feed.push(...advanceAuction(state, season, playersById, state.dynamicPlayers));
    if (state.auction?.status === "complete") {
      feed.push(...ensureMinimumSquads(state, season, playersById));
      state.matches = createLeagueSchedule(
        season,
        state.franchises.map((f) => f.id),
        state.seed,
      );
      state.status = "league";
      state.round = 1;
      state.stage = "league";
      addFeed(
        state,
        "season",
        `Auction complete. IPL ${season.year} league fixtures created — ${state.matches.length} matches.`,
      );
    }
  } else if (state.status === "playoffs" || state.status === "final") {
    updatePlayoffState(state, season);
  }
  return feed;
}

export function submitLineup(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  token: string,
  matchId: string,
  raw: unknown,
): { ok: boolean; error?: string } {
  const match = state.matches.find((m) => m.id === matchId);
  if (!match) return { ok: false, error: "Match not found." };
  if (match.status === "simulated")
    return { ok: false, error: "This match is already complete." };
  const f = state.franchises.find((x) => x.ownerToken === token);
  if (!f) return { ok: false, error: "You are not an owner in this room." };
  if (match.homeId !== f.id && match.awayId !== f.id)
    return { ok: false, error: "Your franchise is not in this match." };
  if (!raw || typeof raw !== "object") return { ok: false, error: "Lineup is required." };
  const rawLineup = raw as Partial<Lineup>;
  if (!Array.isArray(rawLineup.xi)) return { ok: false, error: "Playing XI is required." };
  const lineup: Lineup = {
    xi: rawLineup.xi.map(String),
    captain: String(rawLineup.captain ?? ""),
    viceCaptain: String(rawLineup.viceCaptain ?? ""),
    impactPlayer: String(rawLineup.impactPlayer ?? ""),
    battingOrder: Array.isArray(rawLineup.battingOrder)
      ? rawLineup.battingOrder.map(String)
      : [],
    submittedAt: Date.now(),
  };
  const check = validateLineup(lineup, f.squad.map((s) => s.playerId), playersById);
  if (!check.ok) return { ok: false, error: check.errors[0] };
  match.lineups[f.id] = lineup;
  match.status = "lineups";
  match.lineupSubmitted = { ...(match.lineupSubmitted ?? {}), [f.id]: true };
  const def = season.franchises.find((d) => d.id === f.id);
  addFeed(state, "lineup", `${def?.short ?? f.id} submitted their Playing XI.`);
  return { ok: true };
}

export function handleAction(
  state: RoomState,
  season: SeasonDef,
  token: string,
  action: string,
  payload: Record<string, unknown>,
): { ok: boolean; error?: string; feed?: string[]; token?: string } {
  const playersById = playerMap(season);
  switch (action) {
    case "join": {
      const name = String(payload.name ?? "").trim();
      const franchiseId = String(payload.franchiseId ?? "");
      if (!name) return { ok: false, error: "Enter your name." };
      if (!franchiseId) return { ok: false, error: "Choose a franchise." };
      return joinRoom(state, season, name, franchiseId);
    }
    case "retention": {
      const f = state.franchises.find((x) => x.ownerToken === token);
      if (!f) return { ok: false, error: "You are not an owner in this room." };
      const playerIds = Array.isArray(payload.playerIds)
        ? payload.playerIds.map(String)
        : [];
      return submitRetention(state, season, playersById, f.id, playerIds);
    }
    case "startAuction": {
      const f = state.franchises.find((x) => x.ownerToken === token);
      if (!f) return { ok: false, error: "You are not an owner in this room." };
      if (state.status !== "lobby")
        return { ok: false, error: "The auction has already started." };
      const feed = finalizeRetention(state, season, playersById, state.dynamicPlayers);
      feed.push(...startAuction(state, season));
      return { ok: true, feed };
    }
    case "bid": {
      const f = state.franchises.find((x) => x.ownerToken === token);
      if (!f) return { ok: false, error: "You are not an owner in this room." };
      return placeBid(state, season, playersById, f.id, Number(payload.amount));
    }
    case "fastForward": {
      const f = state.franchises.find((x) => x.ownerToken === token);
      if (!f) return { ok: false, error: "You are not an owner in this room." };
      const feed = fastForwardAuction(state, season, playersById, state.dynamicPlayers);
      return { ok: true, feed };
    }
    case "skipLot": {
      const f = state.franchises.find((x) => x.ownerToken === token);
      if (!f) return { ok: false, error: "You are not an owner in this room." };
      const feed = skipCurrentLot(state, season, playersById);
      return { ok: true, feed };
    }
    case "submitLineup": {
      return submitLineup(
        state,
        season,
        playersById,
        token,
        String(payload.matchId ?? ""),
        payload.lineup,
      );
    }
    case "simulateRound":
      return simulateCurrentRound(state, season);
    case "simulatePlayoff":
      return simulateCurrentPlayoff(state, season);
    default:
      return { ok: false, error: "Unknown action." };
  }
}

export function sanitizeState(state: RoomState, token?: string): RoomState {
  const clone = structuredClone(state);
  for (const f of clone.franchises) {
    delete f.ownerToken;
    if (f.isAI) delete f.ownerName;
  }
  delete clone.hostToken;

  for (const m of clone.matches) {
    const submittedIds = new Set(Object.keys(m.lineups));
    const bothSubmitted = submittedIds.size >= 2;
    const simulated = m.status === "simulated";
    const submitted: Record<string, boolean> = {
      [m.homeId]: submittedIds.has(m.homeId),
      [m.awayId]: submittedIds.has(m.awayId),
    };
    for (const fid of Object.keys(m.lineups)) {
      const isMine =
        Boolean(token) &&
        state.franchises.find((x) => x.id === fid)?.ownerToken === token;
      if (!isMine && !bothSubmitted && !simulated) delete m.lineups[fid];
    }
    m.lineupSubmitted = submitted;
  }
  return clone;
}

export function getResponse(
  state: RoomState,
  token?: string,
): {
  state: RoomState;
  me: { franchiseId: string; ownerName: string; token: string; isHost: boolean } | null;
} {
  const meFranchise = state.franchises.find((f) => f.ownerToken === token);
  return {
    state: sanitizeState(state, token),
    me: meFranchise
      ? {
          franchiseId: meFranchise.id,
          ownerName: meFranchise.ownerName ?? "Owner",
          token: token ?? "",
          isHost: state.hostToken === token,
        }
      : null,
  };
}

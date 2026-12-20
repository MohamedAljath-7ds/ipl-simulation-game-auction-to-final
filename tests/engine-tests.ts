import assert from "node:assert";
import { getSeason } from "../src/lib/data/seasons";
import { createRoom, playerMap } from "../src/lib/engine/room";
import { advanceAuction, placeBid } from "../src/lib/engine/auction";
import { computeStandings } from "../src/lib/engine/tournament";
import type {
  InningsState,
  MatchConditions,
  MatchState,
  RoomState,
} from "../src/lib/data/types";

const season = getSeason(2026);
const playersById = playerMap(season);
const premium = season.players.find((p) => p.baseCategory === "premium")!;
const regular = season.players.find((p) => p.baseCategory === "regular")!;

const results: { name: string; ok: boolean; message?: string }[] = [];
function test(name: string, fn: () => void) {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, message: (error as Error).message });
  }
}

function freshRoom(): RoomState {
  return createRoom({
    code: "TEST",
    season,
    ownerName: "Tester",
    franchiseId: "csk",
    token: "token",
  });
}

function setupAuction(
  state: RoomState,
  playerId: string,
  bid: number,
  highBidderId: string | null,
): void {
  state.status = "auction";
  state.auction = {
    lots: [playerId],
    index: 0,
    currentPlayerId: playerId,
    currentBid: bid,
    highBidderId,
    timerEndsAt: 0,
    lotStartedAt: 0,
    lastAiTick: 0,
    bids: [],
    sold: [],
    unsold: [],
    status: "active",
  };
}

function activeAuction(state: RoomState, playerId: string): void {
  state.status = "auction";
  state.auction = {
    lots: [playerId],
    index: 0,
    currentPlayerId: playerId,
    currentBid: 0,
    highBidderId: null,
    timerEndsAt: Date.now() + 10000,
    lotStartedAt: Date.now(),
    lastAiTick: 0,
    bids: [],
    sold: [],
    unsold: [],
    status: "active",
  };
}

function makeInnings(
  battingTeamId: string,
  bowlingTeamId: string,
  runs: number,
  wickets: number,
  balls: number,
): InningsState {
  return {
    battingTeamId,
    bowlingTeamId,
    runs,
    wickets,
    balls,
    batting: [],
    bowling: [],
    extras: 0,
    fow: [],
    partnerships: [],
    phaseScores: [],
    topPerformers: { batting: [], bowling: [] },
    timeline: [],
  };
}

function makeMatch(
  id: string,
  homeId: string,
  awayId: string,
  spec: {
    winnerId: string | null;
    loserId: string | null;
    tied?: boolean;
    superOver?: boolean;
    innings?: InningsState[];
  },
): MatchState {
  const superOver =
    spec.superOver && spec.winnerId
      ? { scores: [1, 0], winnerId: spec.winnerId, detail: "Super Over" }
      : undefined;
  return {
    id,
    stage: "league",
    round: 1,
    homeId,
    awayId,
    venueId: "chepauk",
    conditions: {} as MatchConditions,
    status: "simulated",
    lineups: {},
    result: {
      matchId: id,
      venueId: "chepauk",
      conditions: {} as MatchConditions,
      toss: { winnerId: homeId, decision: "elects to bat" },
      innings: spec.innings ?? [],
      result: {
        winnerId: spec.winnerId,
        loserId: spec.loserId,
        margin: spec.winnerId ? "won" : "no result",
        tied: spec.tied ?? false,
        superOver,
      },
      pom: { playerId: "", name: "", teamId: spec.winnerId ?? "", line: "" },
      timeline: [],
      simulatedAt: 0,
    },
  } as MatchState;
}

function win(id: string, homeId: string, awayId: string, winnerId: string): MatchState {
  return makeMatch(id, homeId, awayId, {
    winnerId,
    loserId: winnerId === homeId ? awayId : homeId,
  });
}

/* ------------------------------------------------------------------ */
/* Auction economy                                                     */
/* ------------------------------------------------------------------ */

test("All 10 franchises begin with exactly ₹120.00 Cr", () => {
  const state = freshRoom();
  assert.equal(state.franchises.length, 10);
  for (const f of state.franchises) {
    assert.equal(season.purse - f.spent, 120);
  }
});

test("Premium base price is ₹2.00 Cr and regular is ₹45 L", () => {
  assert.equal(season.basePrices.premium, 2);
  assert.equal(season.basePrices.regular, 0.45);
  assert.equal(premium.basePrice, 2);
  assert.equal(regular.basePrice, 0.45);
});

test("A ₹2.00 Cr player purchase leaves ₹118.00 Cr", () => {
  const state = freshRoom();
  setupAuction(state, premium.id, 2, "csk");
  advanceAuction(state, season, playersById, state.dynamicPlayers, Date.now());
  const csk = state.franchises.find((f) => f.id === "csk")!;
  assert.equal(csk.spent, 2);
  assert.equal(season.purse - csk.spent, 118);
});

test("A ₹45 L player purchase leaves ₹119.55 Cr", () => {
  const state = freshRoom();
  setupAuction(state, regular.id, 0.45, "csk");
  advanceAuction(state, season, playersById, state.dynamicPlayers, Date.now());
  const csk = state.franchises.find((f) => f.id === "csk")!;
  assert.equal(csk.spent, 0.45);
  assert.ok(Math.abs(season.purse - csk.spent - 119.55) < 1e-9);
});

test("A franchise cannot spend more than its remaining purse", () => {
  const state = freshRoom();
  activeAuction(state, regular.id);
  const res = placeBid(state, season, playersById, "csk", 999);
  assert.equal(res.ok, false);
  assert.match(res.error ?? "", /purse/i);
});

test("Unsold players do not reduce the purse", () => {
  const state = freshRoom();
  setupAuction(state, premium.id, 0, null);
  advanceAuction(state, season, playersById, state.dynamicPlayers, Date.now());
  const csk = state.franchises.find((f) => f.id === "csk")!;
  assert.equal(csk.spent, 0);
  assert.equal(season.purse - csk.spent, 120);
  assert.equal(state.auction?.unsold.length, 1);
});

test("A bid that prevents completing the minimum squad is rejected", () => {
  const state = freshRoom();
  const csk = state.franchises.find((f) => f.id === "csk")!;
  const picks = season.players.slice(0, 3);
  csk.squad = picks.map((p) => ({ playerId: p.id, price: 0.45, source: "auction" as const }));
  csk.spent = 119.5;
  activeAuction(state, regular.id);
  const res = placeBid(state, season, playersById, "csk", 0.45);
  assert.equal(res.ok, false);
  assert.match(res.error ?? "", /minimum squad/i);
});

/* ------------------------------------------------------------------ */
/* Points and standings                                                */
/* ------------------------------------------------------------------ */

test("Four wins and one unresolved tie produce 9 points", () => {
  const matches: MatchState[] = [];
  for (let i = 0; i < 4; i++) matches.push(win(`mi-w${i}`, "mi", "csk", "mi"));
  for (let i = 0; i < 4; i++) matches.push(win(`mi-l${i}`, "mi", "rr", "rr"));
  matches.push(makeMatch("mi-tie", "mi", "gt", { winnerId: null, loserId: null, tied: true }));
  const table = computeStandings(freshRoom().franchises, matches);
  const mi = table.find((r) => r.franchiseId === "mi")!;
  assert.equal(mi.played, 9);
  assert.equal(mi.won, 4);
  assert.equal(mi.lost, 4);
  assert.equal(mi.tied, 1);
  assert.equal(mi.points, 9);
});

test("Five wins and one unresolved tie produce 11 points", () => {
  const matches: MatchState[] = [];
  for (let i = 0; i < 5; i++) matches.push(win(`rcb-w${i}`, "rcb", "srh", "rcb"));
  for (let i = 0; i < 3; i++) matches.push(win(`rcb-l${i}`, "dc", "rcb", "dc"));
  matches.push(makeMatch("rcb-tie", "rcb", "kkr", { winnerId: null, loserId: null, tied: true }));
  const table = computeStandings(freshRoom().franchises, matches);
  const rcb = table.find((r) => r.franchiseId === "rcb")!;
  assert.equal(rcb.played, 9);
  assert.equal(rcb.won, 5);
  assert.equal(rcb.lost, 3);
  assert.equal(rcb.tied, 1);
  assert.equal(rcb.points, 11);
});

test("A no-result match awards one point to each team", () => {
  const matches = [
    makeMatch("nr", "dc", "pbks", { winnerId: null, loserId: null, tied: false }),
  ];
  const table = computeStandings(freshRoom().franchises, matches);
  const dc = table.find((r) => r.franchiseId === "dc")!;
  const pbks = table.find((r) => r.franchiseId === "pbks")!;
  assert.equal(dc.points, 1);
  assert.equal(pbks.points, 1);
  assert.equal(dc.noResults, 1);
  assert.equal(pbks.noResults, 1);
});

test("A Super Over winner receives 2 points and the loser 0", () => {
  const matches = [
    makeMatch("so", "csk", "rr", {
      winnerId: "csk",
      loserId: "rr",
      tied: true,
      superOver: true,
    }),
  ];
  const table = computeStandings(freshRoom().franchises, matches);
  const csk = table.find((r) => r.franchiseId === "csk")!;
  const rr = table.find((r) => r.franchiseId === "rr")!;
  assert.equal(csk.points, 2);
  assert.equal(csk.won, 1);
  assert.equal(csk.tied, 0);
  assert.equal(rr.points, 0);
  assert.equal(rr.lost, 1);
  assert.equal(rr.tied, 0);
});

test("Repeated standings calculation does not award duplicate points", () => {
  const matches = [win("a", "mi", "csk", "mi"), win("b", "rcb", "rr", "rcb")];
  const first = computeStandings(freshRoom().franchises, matches);
  const second = computeStandings(freshRoom().franchises, matches);
  assert.deepEqual(first, second);
  const mi = first.find((r) => r.franchiseId === "mi")!;
  assert.equal(mi.points, 2);
  assert.equal(mi.won, 1);
  assert.equal(mi.played, 1);
});

test("NRR uses innings, all-out full quota and the standard formula", () => {
  const innings: InningsState[] = [
    makeInnings("csk", "mi", 180, 10, 108),
    makeInnings("mi", "csk", 160, 6, 117),
  ];
  const matches = [
    makeMatch("nrr", "csk", "mi", {
      winnerId: "csk",
      loserId: "mi",
      innings,
    }),
  ];
  const table = computeStandings(freshRoom().franchises, matches);
  const csk = table.find((r) => r.franchiseId === "csk")!;
  const mi = table.find((r) => r.franchiseId === "mi")!;
  const expectedCsk = 180 / 20 - 160 / (117 / 6);
  const expectedMi = 160 / (117 / 6) - 180 / 20;
  assert.ok(Math.abs(csk.nrr - expectedCsk) < 1e-9);
  assert.ok(Math.abs(mi.nrr - expectedMi) < 1e-9);
  assert.equal(csk.points, 2);
  assert.equal(mi.points, 0);
});

test("Played, wins, losses, ties and no-results always reconcile", () => {
  const matches: MatchState[] = [
    win("a", "mi", "csk", "mi"),
    win("b", "rr", "gt", "rr"),
    makeMatch("c", "dc", "pbks", { winnerId: null, loserId: null, tied: true }),
    makeMatch("d", "kkr", "srh", { winnerId: null, loserId: null, tied: false }),
    makeMatch("e", "lsg", "rcb", {
      winnerId: "lsg",
      loserId: "rcb",
      tied: true,
      superOver: true,
    }),
  ];
  const table = computeStandings(freshRoom().franchises, matches);
  for (const row of table) {
    assert.equal(row.played, row.won + row.lost + row.tied + row.noResults);
    assert.equal(row.points, row.won * 2 + row.tied + row.noResults);
  }
  const totalPoints = table.reduce((a, r) => a + r.points, 0);
  assert.equal(totalPoints, matches.length * 2);
});

test("Rankings update after match results", () => {
  const franchises = freshRoom().franchises;
  const before = computeStandings(franchises, []);
  const matches = [win("w", "mi", "csk", "mi")];
  const after = computeStandings(franchises, matches);
  const miBefore = before.find((r) => r.franchiseId === "mi")!;
  const miAfter = after.find((r) => r.franchiseId === "mi")!;
  assert.equal(miBefore.points, 0);
  assert.equal(miAfter.points, 2);
  assert.equal(after[0].franchiseId, "mi");
});

/* ------------------------------------------------------------------ */

let failures = 0;
for (const r of results) {
  if (r.ok) {
    console.log(`PASS  ${r.name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${r.name}\n      ${r.message}`);
  }
}
console.log(`\nSUMMARY: ${results.length - failures} passed, ${failures} failed, ${results.length} total`);
if (failures > 0) process.exit(1);

import type {
  AuctionState,
  FranchiseState,
  PlayerDef,
  PlayerDynamic,
  RoomState,
  SeasonDef,
} from "@/lib/data/types";
import { venueAsConditions } from "./conditions";
import {
  nextIncrement,
  remainingPurse,
  remainingSlots,
  roleCounts,
  valuation,
} from "./ratings";
import { makeRng, shuffle } from "./rng";
import { formatCr } from "@/lib/shared";

export const LOT_SECONDS = 16;
export const AI_TICK_MS = 1500;

function homeVenueId(season: SeasonDef, franchiseId: string): string {
  return (
    season.franchises.find((f) => f.id === franchiseId)?.venueId ?? season.venues[0].id
  );
}

function minBasePrice(season: SeasonDef): number {
  return Math.min(season.basePrices.premium, season.basePrices.regular);
}

function minimumReserve(season: SeasonDef, f: FranchiseState): number {
  const slotsNeeded = Math.max(0, season.minimumSquad - f.squad.length - 1);
  return Math.round(slotsNeeded * minBasePrice(season) * 100) / 100;
}

function nextBidAmount(currentBid: number, basePrice: number): number {
  if (currentBid <= 0) return basePrice;
  return Math.round((currentBid + nextIncrement(currentBid)) * 10) / 10;
}

function overseasCount(f: FranchiseState, playersById: Map<string, PlayerDef>): number {
  let n = 0;
  for (const s of f.squad) {
    const p = playersById.get(s.playerId);
    if (p && p.country !== "IND") n += 1;
  }
  return n;
}

function canBuy(
  f: FranchiseState,
  player: PlayerDef,
  amount: number,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
): boolean {
  if (remainingSlots(season, f) <= 0) return false;
  if (amount > remainingPurse(season, f)) return false;
  const purseAfter = remainingPurse(season, f) - amount;
  if (purseAfter < minimumReserve(season, f)) return false;
  if (player.country !== "IND" && overseasCount(f, playersById) >= season.overseasLimit)
    return false;
  return true;
}

function autoRetention(
  f: FranchiseState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
): string[] {
  const def = season.franchises.find((x) => x.id === f.id);
  if (!def) return [];
  const venue = season.venues.find((v) => v.id === def.venueId) ?? season.venues[0];
  const conditions = venueAsConditions(venue);
  const scored = def.shortlist
    .map((id) => {
      const p = playersById.get(id);
      if (!p) return null;
      return {
        p,
        val: valuation(p, f, season, playersById, dynamic, venue, conditions),
        cost: p.basePrice,
      };
    })
    .filter((x): x is { p: PlayerDef; val: number; cost: number } => Boolean(x));

  scored.sort((a, b) => b.val - b.cost * 0.6 - (a.val - a.cost * 0.6));
  const picks: string[] = [];
  let spend = 0;
  for (const c of scored) {
    if (picks.length >= season.retentionMax) break;
    if (spend + c.cost > season.purse * 0.42) continue;
    if (
      c.cost >= 15 &&
      picks.filter((id) => (playersById.get(id)?.basePrice ?? 0) >= 15).length >= 2
    )
      continue;
    picks.push(c.p.id);
    spend += c.cost;
  }
  return picks;
}

export function submitRetention(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  franchiseId: string,
  playerIds: string[],
): { ok: boolean; error?: string } {
  if (state.status !== "lobby") return { ok: false, error: "Retention is already closed." };
  const f = state.franchises.find((x) => x.id === franchiseId);
  const def = season.franchises.find((x) => x.id === franchiseId);
  if (!f || !def) return { ok: false, error: "Franchise not found." };
  const picks = [...new Set(playerIds)];
  if (picks.length > season.retentionMax)
    return { ok: false, error: `You can retain at most ${season.retentionMax} players.` };
  for (const id of picks) {
    if (!def.shortlist.includes(id))
      return { ok: false, error: "That player is not on your retention shortlist." };
    if (!playersById.has(id)) return { ok: false, error: "Player not in season database." };
  }
  const spend = picks.reduce((sum, id) => sum + (playersById.get(id)?.basePrice ?? 0), 0);
  if (spend > Math.round(season.purse * 0.5))
    return { ok: false, error: "Retention spend exceeds the allowed budget (₹60cr)." };
  state.retention.submitted[franchiseId] = picks;
  return { ok: true };
}

export function finalizeRetention(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
): string[] {
  const feed: string[] = [];
  for (const f of state.franchises) {
    const def = season.franchises.find((x) => x.id === f.id);
    if (!def) continue;
    const submitted = state.retention.submitted[f.id];
    let picks =
      submitted !== undefined ? [...submitted] : autoRetention(f, season, playersById, dynamic);
    picks = [...new Set(picks)]
      .filter((id) => def.shortlist.includes(id) && playersById.has(id))
      .slice(0, season.retentionMax);

    let spend = 0;
    picks = picks.filter((id) => {
      const p = playersById.get(id);
      if (!p) return false;
      if (spend + p.basePrice > Math.round(season.purse * 0.5)) return false;
      spend += p.basePrice;
      return true;
    });

    f.retained = picks;
    f.squad = [];
    f.spent = 0;
    for (const id of picks) {
      const p = playersById.get(id);
      if (!p) continue;
      f.squad.push({ playerId: id, price: p.basePrice, source: "retained" });
      f.spent += p.basePrice;
    }
    state.retention.submitted[f.id] = picks;
    feed.push(
      `${def.short} retained ${picks.length ? picks.map((id) => playersById.get(id)?.name).join(", ") : "no players"}`,
    );
  }
  return feed;
}

function startLot(state: RoomState, season: SeasonDef, now: number, feed: string[]): void {
  const a = state.auction;
  if (!a) return;
  if (a.index >= a.lots.length) {
    a.status = "complete";
    a.currentPlayerId = null;
    feed.push("Auction complete. All lots resolved.");
    return;
  }
  a.currentPlayerId = a.lots[a.index];
  a.currentBid = 0;
  a.highBidderId = null;
  a.timerEndsAt = now + LOT_SECONDS * 1000;
  a.lotStartedAt = now;
  a.lastAiTick = 0;
  const p = season.players.find((x) => x.id === a.currentPlayerId);
  feed.push(`Lot ${a.index + 1}: ${p?.name} — base ${formatCr(p?.basePrice ?? 0)}`);
}

export function startAuction(state: RoomState, season: SeasonDef, now = Date.now()): string[] {
  const feed: string[] = [];
  const retained = new Set(state.franchises.flatMap((f) => f.retained));
  const available = season.players.filter((p) => !retained.has(p.id)).map((p) => p.id);
  const lots = shuffle(makeRng("auction-lots", state.seed, state.seasonYear), available);
  state.auction = {
    lots,
    index: 0,
    currentPlayerId: null,
    currentBid: 0,
    highBidderId: null,
    timerEndsAt: now + LOT_SECONDS * 1000,
    lotStartedAt: now,
    lastAiTick: 0,
    bids: [],
    sold: [],
    unsold: [],
    status: "active",
    lastEvent: "Auction is live.",
  };
  state.status = "auction";
  startLot(state, season, now, feed);
  return feed;
}

function resolveCurrentLot(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  now: number,
  feed: string[],
  forceUnsold = false,
): void {
  const a = state.auction;
  if (!a || !a.currentPlayerId) return;
  const player = playersById.get(a.currentPlayerId);
  const high = state.franchises.find((f) => f.id === a.highBidderId);
  const canSell =
    !forceUnsold &&
    Boolean(high) &&
    a.currentBid > 0 &&
    Boolean(player) &&
    canBuy(high!, player!, a.currentBid, season, playersById);

  if (canSell && high && player) {
    high.squad.push({ playerId: player.id, price: a.currentBid, source: "auction" });
    high.spent += a.currentBid;
    a.sold.push({ playerId: player.id, franchiseId: high.id, price: a.currentBid });
    feed.push(`${player.name} sold to ${high.id.toUpperCase()} for ${formatCr(a.currentBid)}`);
  } else {
    a.unsold.push(a.currentPlayerId);
    feed.push(`${player?.name ?? a.currentPlayerId} went unsold`);
  }

  a.index += 1;
  a.bids = a.bids.slice(-60);
  a.lastAiTick = 0;
  startLot(state, season, now, feed);
}

function aiBidDecision(
  f: FranchiseState,
  a: AuctionState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
  force: boolean,
): number | null {
  if (!a.currentPlayerId) return null;
  if (f.id === a.highBidderId) return null;
  const player = playersById.get(a.currentPlayerId);
  if (!player) return null;
  if (remainingSlots(season, f) <= 0) return null;
  if (player.country !== "IND" && overseasCount(f, playersById) >= season.overseasLimit)
    return null;

  const amount = nextBidAmount(a.currentBid, player.basePrice);
  if (amount > remainingPurse(season, f)) return null;
  if (!canBuy(f, player, amount, season, playersById)) return null;

  const def = season.franchises.find((x) => x.id === f.id);
  const venue = season.venues.find((v) => v.id === def?.venueId) ?? season.venues[0];
  const conditions = venueAsConditions(venue);
  let val = valuation(player, f, season, playersById, dynamic, venue, conditions);
  if (f.squad.length < season.minimumSquad) val *= 1.12;

  if (amount > val * 1.12) return null;
  if (a.currentBid > 0) {
    const threshold =
      f.strategy === "aggressive"
        ? 0.98
        : f.strategy === "frugal"
          ? 0.8
          : f.strategy === "opportunist"
            ? 0.88
            : 0.92;
    if (a.currentBid >= val * threshold) return null;
  }

  if (!force) {
    const rng = makeRng(
      "ai-bid",
      season.year,
      player.id,
      f.id,
      a.currentBid,
      a.bids.length,
    );
    const willingness =
      f.strategy === "aggressive" ? 0.85 : f.strategy === "frugal" ? 0.42 : 0.62;
    if (rng() > willingness) return null;
  }

  return amount;
}

function applyBid(
  state: RoomState,
  f: FranchiseState,
  amount: number,
  ai: boolean,
  now: number,
): void {
  const a = state.auction;
  if (!a) return;
  a.currentBid = amount;
  a.highBidderId = f.id;
  a.bids.push({ franchiseId: f.id, amount, ts: now, ai });
  a.bids = a.bids.slice(-80);
  a.timerEndsAt = Math.min(a.lotStartedAt + 28000, Math.max(a.timerEndsAt, now + 6000));
}

export function advanceAuction(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
  now = Date.now(),
): string[] {
  const feed: string[] = [];
  const a = state.auction;
  if (!a || a.status !== "active") return feed;
  if (!a.currentPlayerId) {
    startLot(state, season, now, feed);
    return feed;
  }

  if (now >= a.timerEndsAt) {
    resolveCurrentLot(state, season, playersById, now, feed);
    return feed;
  }

  if (now - a.lastAiTick >= AI_TICK_MS) {
    a.lastAiTick = now;
    const candidates = state.franchises.filter(
      (f) => f.isAI && f.id !== a.highBidderId,
    );
    if (candidates.length) {
      const offset = a.bids.length % candidates.length;
      const ordered = [...candidates.slice(offset), ...candidates.slice(0, offset)];
      let bidCount = 0;
      for (const f of ordered) {
        if (bidCount >= 2) break;
        const amount = aiBidDecision(f, a, season, playersById, dynamic, false);
        if (amount !== null) {
          applyBid(state, f, amount, true, now);
          const p = playersById.get(a.currentPlayerId);
          feed.push(`${f.id.toUpperCase()} bid ${formatCr(amount)} for ${p?.name}`);
          bidCount += 1;
        }
      }
    }
  }
  return feed;
}

export function placeBid(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  franchiseId: string,
  rawAmount: number,
  now = Date.now(),
): { ok: boolean; error?: string } {
  const a = state.auction;
  if (!a || a.status !== "active" || !a.currentPlayerId)
    return { ok: false, error: "The auction is not active." };
  if (now >= a.timerEndsAt) return { ok: false, error: "The bidding clock has expired." };
  const f = state.franchises.find((x) => x.id === franchiseId);
  if (!f) return { ok: false, error: "Franchise not found." };
  if (f.id === a.highBidderId)
    return { ok: false, error: "Your franchise is already the highest bidder." };
  const player = playersById.get(a.currentPlayerId);
  if (!player) return { ok: false, error: "Player not found." };
  if (remainingSlots(season, f) <= 0)
    return { ok: false, error: "Your squad is full." };
  if (player.country !== "IND" && overseasCount(f, playersById) >= season.overseasLimit)
    return { ok: false, error: "Overseas quota is full." };

  const amount = Math.round(rawAmount * 10) / 10;
  const minAmount =
    a.currentBid > 0 ? a.currentBid + nextIncrement(a.currentBid) : player.basePrice;
  if (amount < minAmount)
    return { ok: false, error: `Bid must be at least ₹${minAmount}cr.` };
  if (amount > remainingPurse(season, f))
    return { ok: false, error: "Bid exceeds your remaining purse." };
  const purseAfter = remainingPurse(season, f) - amount;
  const reserve = Math.max(0, season.minimumSquad - f.squad.length - 1) * minBasePrice(season);
  if (purseAfter < reserve)
    return { ok: false, error: "Bid would leave insufficient purse to complete your minimum squad." };

  applyBid(state, f, amount, false, now);
  return { ok: true };
}

export function fastForwardAuction(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
  dynamic: Record<string, PlayerDynamic>,
): string[] {
  const feed: string[] = [];
  const a = state.auction;
  if (!a || a.status !== "active") return feed;
  a.autoResolved = true;
  const now = Date.now();
  let guard = 0;

  while (a.status === "active" && guard < 500) {
    guard += 1;
    if (!a.currentPlayerId) {
      startLot(state, season, now, feed);
      continue;
    }
    let bidGuard = 0;
    while (bidGuard < 90) {
      bidGuard += 1;
      const bids: { f: FranchiseState; amount: number }[] = [];
      for (const f of state.franchises) {
        if (f.id === a.highBidderId) continue;
        const amount = aiBidDecision(f, a, season, playersById, dynamic, true);
        if (amount !== null && amount > a.currentBid) bids.push({ f, amount });
      }
      if (!bids.length) break;
      bids.sort((x, y) => x.amount - y.amount);
      for (const b of bids) {
        if (b.amount > a.currentBid) applyBid(state, b.f, b.amount, true, now);
      }
    }
    resolveCurrentLot(state, season, playersById, now, feed);
  }

  if (a.status === "active") {
    a.status = "complete";
    a.currentPlayerId = null;
  }
  return feed;
}

export function skipCurrentLot(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
): string[] {
  const feed: string[] = [];
  const a = state.auction;
  if (!a || a.status !== "active" || !a.currentPlayerId) return feed;
  resolveCurrentLot(state, season, playersById, Date.now(), feed, true);
  return feed;
}

/**
 * Guarantee every franchise can field a match XI. Cheapest unsold players are
 * added as emergency wildcard picks if the auction left a squad short.
 */
export function ensureMinimumSquads(
  state: RoomState,
  season: SeasonDef,
  playersById: Map<string, PlayerDef>,
): string[] {
  const feed: string[] = [];
  const inSquads = new Set(state.franchises.flatMap((f) => f.squad.map((s) => s.playerId)));
  const available = season.players
    .filter((p) => !inSquads.has(p.id))
    .map((p) => p.id);

  for (const f of state.franchises) {
    if (f.squad.length >= season.minimumSquad) continue;
    const def = season.franchises.find((x) => x.id === f.id);
    const counts = roleCounts(f, playersById);
    const pool = available
      .map((id) => playersById.get(id))
      .filter((p): p is PlayerDef => Boolean(p))
      .sort((a, b) => {
        const aKeeper = counts.WK === 0 && a.role === "WK" ? -1000 : 0;
        const bKeeper = counts.WK === 0 && b.role === "WK" ? -1000 : 0;
        const aBowl = counts.BWL + counts.ALL < 4 && (a.role === "BWL" || a.role === "ALL") ? -500 : 0;
        const bBowl = counts.BWL + counts.ALL < 4 && (b.role === "BWL" || b.role === "ALL") ? -500 : 0;
        return aKeeper + aBowl + a.basePrice - (bKeeper + bBowl + b.basePrice);
      });

    for (const p of pool) {
      if (f.squad.length >= season.minimumSquad) break;
      const purse = remainingPurse(season, f);
      const affordable = purse >= p.basePrice;
      const price = affordable ? p.basePrice : 0;
      f.squad.push({
        playerId: p.id,
        price,
        source: affordable ? "wildcard" : "wildcard",
      });
      f.spent += price;
      const idx = available.indexOf(p.id);
      if (idx >= 0) available.splice(idx, 1);
      feed.push(`${def?.short ?? f.id} added ${p.name} as an emergency wildcard`);
    }
  }
  return feed;
}

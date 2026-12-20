"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CircleDollarSign,
  FastForward,
  Gavel,
  Info,
  SkipForward,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import type { PlayerDef } from "@/lib/data/types";
import { currentRating, nextIncrement } from "@/lib/engine/ratings";
import { cn, formatCr } from "@/lib/shared";
import type { ScreenProps } from "./screenTypes";
import {
  Button,
  Chip,
  LiveDot,
  Panel,
  PlayerAvatar,
  ProgressRing,
  SectionHead,
  StatBar,
  TeamBadge,
} from "./ui";

const LOT_WINDOW = 16;

export default function Auction({
  season,
  state,
  me,
  onAction,
  busy,
  onGoTab,
  onViewPlayer,
}: ScreenProps) {
  const auction = state.auction;
  const [now, setNow] = useState<number | null>(null);
  const [confirmFast, setConfirmFast] = useState(false);

  useEffect(() => {
    if (!auction || auction.status !== "active") return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [auction]);

  const currentPlayer: PlayerDef | undefined = useMemo(
    () =>
      auction?.currentPlayerId
        ? season.players.find((p) => p.id === auction.currentPlayerId)
        : undefined,
    [auction, season.players],
  );

  const myFranchise = state.franchises.find((f) => f.id === me?.franchiseId);
  const myDef = season.franchises.find((f) => f.id === me?.franchiseId);
  const myPurse = myFranchise ? Math.max(0, season.purse - myFranchise.spent) : 0;
  const mySlots = myFranchise ? Math.max(0, season.squadLimit - myFranchise.squad.length) : 0;

  const squadPlayers =
    myFranchise?.squad
      .map((s) => season.players.find((p) => p.id === s.playerId))
      .filter((p): p is PlayerDef => Boolean(p)) ?? [];
  const counts = { BAT: 0, BWL: 0, ALL: 0, WK: 0, overseas: 0 };
  for (const p of squadPlayers) {
    counts[p.role] += 1;
    if (p.country !== "IND") counts.overseas += 1;
  }

  const currentBid = auction?.currentBid ?? 0;
  const basePrice = currentPlayer?.basePrice ?? 0;
  const minBid =
    currentBid > 0
      ? Math.round((currentBid + nextIncrement(currentBid)) * 10) / 10
      : basePrice;

  const remainingMs = auction && now !== null ? Math.max(0, auction.timerEndsAt - now) : null;
  const remainingSec = remainingMs === null ? null : Math.ceil(remainingMs / 1000);
  const ringValue = remainingMs === null ? 0 : remainingMs / (LOT_WINDOW * 1000);

  const isHigh = Boolean(myFranchise && auction?.highBidderId === myFranchise.id);
  const overseasFull =
    Boolean(currentPlayer && currentPlayer.country !== "IND" && counts.overseas >= season.overseasLimit);
  const canOpenBid =
    Boolean(myFranchise && !myFranchise.isAI && auction?.status === "active" && currentPlayer) &&
    mySlots > 0 &&
    !overseasFull &&
    remainingMs !== 0;

  if (!auction) {
    return (
      <div className="space-y-5">
        <SectionHead
          eyebrow="Auction"
          title="The auction room"
          subtitle="The auction has not started yet. Return to the lobby to lock retention and begin bidding."
          action={
            <Button onClick={() => onGoTab("lobby")} disabled={state.status !== "lobby"}>
              Go to lobby <ArrowRight size={14} />
            </Button>
          }
        />
        <Panel className="p-8 text-center">
          <Gavel size={32} className="mx-auto text-[var(--muted)]" />
          <p className="mt-3 font-display text-xl font-bold text-white">No auction is live</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            All ten franchises participate in the same auction. AI teams bid strategically on
            their own squad needs, budget and venue strategy.
          </p>
        </Panel>
      </div>
    );
  }

  if (auction.status === "complete") {
    const soldByFranchise = new Map<string, number>();
    for (const s of auction.sold) {
      soldByFranchise.set(s.franchiseId, (soldByFranchise.get(s.franchiseId) ?? 0) + 1);
    }
    return (
      <div className="space-y-5">
        <SectionHead
          eyebrow="Auction complete"
          title="The dust has settled"
          subtitle={`${auction.sold.length} players sold · ${auction.unsold.length} unsold · ${myFranchise?.squad.length ?? 0} players in your squad`}
          action={<Button onClick={() => onGoTab("dashboard")}>Go to dashboard <ArrowRight size={14} /></Button>}
        />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <Panel className="p-4">
            <h3 className="font-display text-lg font-bold text-white">Latest sales</h3>
            <div className="mt-3 space-y-1.5">
              {[...auction.sold].reverse().slice(0, 14).map((s) => {
                const p = season.players.find((x) => x.id === s.playerId);
                const def = season.franchises.find((f) => f.id === s.franchiseId);
                return (
                  <button
                    key={`${s.playerId}-${s.franchiseId}`}
                    onClick={() => p && onViewPlayer(p.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg border border-[var(--border)] p-2 text-left hover:border-[var(--border-strong)]"
                  >
                    <PlayerAvatar player={p!} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{p?.name}</p>
                      <p className="text-[10px] text-[var(--muted)]">{p?.role} · {p?.country}</p>
                    </div>
                    <TeamBadge
                      short={def?.short ?? s.franchiseId.toUpperCase()}
                      color={def?.color ?? "#334155"}
                      accent={def?.accent ?? "#94a3b8"}
                      size="xs"
                    />
                    <span className="w-16 text-right text-xs font-bold text-[var(--gold)]">
                      {formatCr(s.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </Panel>
          <Panel className="p-4">
            <h3 className="font-display text-lg font-bold text-white">Squad summary</h3>
            <div className="mt-3 space-y-1.5">
              {state.franchises.map((f) => {
                const def = season.franchises.find((x) => x.id === f.id);
                return (
                  <div key={f.id} className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-2">
                    <TeamBadge
                      short={def?.short ?? f.id.toUpperCase()}
                      color={def?.color ?? "#334155"}
                      accent={def?.accent ?? "#94a3b8"}
                      size="xs"
                    />
                    <span className="flex-1 truncate text-[11px] text-white">{def?.short}</span>
                    <span className="text-[10px] text-[var(--muted)]">
                      {f.squad.length} players · {formatCr(season.purse - f.spent)} left
                    </span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>
      </div>
    );
  }

  const lotNumber = auction.index + 1;
  const highDef = season.franchises.find((f) => f.id === auction.highBidderId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHead
          eyebrow="Live auction"
          title={`Lot ${lotNumber} of ${auction.lots.length}`}
          subtitle={`${auction.sold.length} sold · ${auction.unsold.length} unsold · ${auction.bids.length} bids in this room`}
          action={
            <div className="flex flex-wrap gap-2">
              <Chip tone="lime">
                <LiveDot /> Live
              </Chip>
              <Chip>{myDef?.short} · {formatCr(myPurse)} left · {mySlots} slots</Chip>
            </div>
          }
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onAction("skipLot")}
            disabled={busy}
          >
            <SkipForward size={13} /> Skip lot
          </Button>
          {!confirmFast ? (
            <Button size="sm" variant="ghost" onClick={() => setConfirmFast(true)}>
              <FastForward size={13} /> Fast-forward
            </Button>
          ) : (
            <div className="flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 p-1">
              <span className="px-1.5 text-[10px] text-amber-200">Resolve all lots?</span>
              <Button size="sm" onClick={() => onAction("fastForward")} disabled={busy}>
                Yes
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmFast(false)}>
                No
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_0.55fr]">
        {/* Main lot */}
        <div className="space-y-4">
          <Panel className="overflow-hidden">
            <div className="relative border-b border-[var(--border)] bg-gradient-to-br from-[#12233a] to-[#08111c] p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <PlayerAvatar player={currentPlayer!} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-2xl font-bold text-white">
                      {currentPlayer?.name}
                    </h2>
                    <Chip>{currentPlayer?.role}</Chip>
                    <Chip>{currentPlayer?.country}</Chip>
                    <Chip tone="gold">Base {formatCr(basePrice)}</Chip>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">
                    {currentPlayer?.battingStyle} · {currentPlayer?.bowlingStyle} · Age{" "}
                    {currentPlayer?.age} · Rating {currentPlayer ? currentRating(currentPlayer, state.dynamicPlayers[currentPlayer.id]) : 0}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {currentPlayer?.role === "WK" && counts.WK === 0 && (
                      <Chip tone="lime">Fills keeper slot</Chip>
                    )}
                    {currentPlayer?.role === "BWL" && counts.BWL < 4 && (
                      <Chip tone="lime">Bowling depth</Chip>
                    )}
                    {currentPlayer?.role === "ALL" && counts.ALL < 2 && (
                      <Chip tone="lime">All-round depth</Chip>
                    )}
                    {overseasFull && <Chip tone="danger">Overseas full</Chip>}
                    {mySlots <= 0 && <Chip tone="danger">Squad full</Chip>}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <ProgressRing
                    value={ringValue}
                    size={64}
                    color={remainingSec !== null && remainingSec <= 5 ? "#f87171" : "#c8f542"}
                  >
                    <div className="text-center">
                      <p
                        className={cn(
                          "font-display text-xl font-extrabold leading-none",
                          remainingSec !== null && remainingSec <= 5 ? "text-red-400" : "text-white",
                        )}
                      >
                        {remainingSec ?? "—"}
                      </p>
                      <p className="text-[8px] uppercase tracking-wider text-[var(--muted)]">sec</p>
                    </div>
                  </ProgressRing>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-[var(--border)] bg-black/25 p-2.5">
                  <p className="text-[9px] uppercase tracking-wider text-[var(--muted)]">Current bid</p>
                  <p className="font-display text-2xl font-extrabold text-[var(--gold)]">
                    {formatCr(currentBid)}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-black/25 p-2.5">
                  <p className="text-[9px] uppercase tracking-wider text-[var(--muted)]">Highest bidder</p>
                  <p className="mt-1 flex items-center gap-1.5">
                    {highDef ? (
                      <TeamBadge
                        short={highDef.short}
                        color={highDef.color}
                        accent={highDef.accent}
                        size="xs"
                      />
                    ) : null}
                    <span className="truncate text-xs font-semibold text-white">
                      {highDef ? highDef.short : "Awaiting bids"}
                    </span>
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-black/25 p-2.5">
                  <p className="text-[9px] uppercase tracking-wider text-[var(--muted)]">Minimum bid</p>
                  <p className="font-display text-xl font-bold text-white">{formatCr(minBid)}</p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-black/25 p-2.5">
                  <p className="text-[9px] uppercase tracking-wider text-[var(--muted)]">Your purse</p>
                  <p className="font-display text-xl font-bold text-white">{formatCr(myPurse)}</p>
                  <p className="text-[9px] text-[var(--muted)]">{mySlots} slots left</p>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
                    Batting profile
                  </p>
                  <StatBar label="Technique" value={currentPlayer!.attributes.technique} />
                  <StatBar label="Power" value={currentPlayer!.attributes.power} tone="warm" />
                  <StatBar label="Rotation" value={currentPlayer!.attributes.rotation} tone="cool" />
                  <StatBar label="Composure" value={currentPlayer!.attributes.composure} />
                </div>
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
                    Bowling profile
                  </p>
                  <StatBar label="Control" value={currentPlayer!.attributes.control} />
                  <StatBar label="Variation" value={currentPlayer!.attributes.variation} tone="cool" />
                  <StatBar label="Pace" value={currentPlayer!.attributes.pace} tone="warm" />
                  <StatBar label="Spin" value={currentPlayer!.attributes.spin} />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {[
                  { label: "Powerplay", value: currentPlayer!.attributes.pp },
                  { label: "Middle", value: currentPlayer!.attributes.middle },
                  { label: "Death", value: currentPlayer!.attributes.death },
                  { label: "Fitness", value: currentPlayer?.attributes.fitness ?? 0 },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg border border-[var(--border)] bg-black/20 p-2 text-center">
                    <p className="font-display text-base font-bold text-white">{Math.round(s.value)}</p>
                    <p className="text-[9px] text-[var(--muted)]">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </Panel>

          {/* Bidding controls */}
          <BidControls
            key={`${auction.currentPlayerId}-${currentBid}`}
            minBid={minBid}
            purse={myPurse}
            slots={mySlots}
            overseasFull={overseasFull}
            isHigh={isHigh}
            expired={remainingMs === 0}
            busy={busy}
            canOpenBid={canOpenBid}
            franchiseName={myDef?.name ?? "Your franchise"}
            onBid={(amount) => onAction("bid", { amount })}
          />

          {/* Bids feed */}
          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Bidding tape</h3>
              <Chip>{auction.bids.length} bids</Chip>
            </div>
            <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-1">
              {[...auction.bids].reverse().slice(0, 18).map((b, i) => {
                const def = season.franchises.find((f) => f.id === b.franchiseId);
                return (
                  <div
                    key={`${b.ts}-${i}`}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-2 py-1.5",
                      b.franchiseId === myFranchise?.id
                        ? "border-[var(--lime)]/30 bg-[var(--lime)]/5"
                        : "border-[var(--border)] bg-white/[0.02]",
                    )}
                  >
                    <TeamBadge
                      short={def?.short ?? b.franchiseId.toUpperCase()}
                      color={def?.color ?? "#334155"}
                      accent={def?.accent ?? "#94a3b8"}
                      size="xs"
                    />
                    <span className="flex-1 truncate text-[11px] font-semibold text-white">
                      {def?.short}
                    </span>
                    <span className="text-[10px] text-[var(--muted)]">{b.ai ? "AI" : "Human"}</span>
                    <span className="w-16 text-right text-xs font-bold text-[var(--gold)]">
                      {formatCr(b.amount)}
                    </span>
                  </div>
                );
              })}
              {auction.bids.length === 0 && (
                <p className="py-4 text-center text-[11px] text-[var(--muted)]">
                  No bids yet. The first bid starts at {formatCr(basePrice)}.
                </p>
              )}
            </div>
          </Panel>
        </div>

        {/* Franchise sidebar */}
        <div className="space-y-3">
          <Panel className="p-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display text-base font-bold text-white">All franchises</h3>
              <Chip>
                <Users size={11} /> {state.franchises.length}
              </Chip>
            </div>
            <div className="mt-2 space-y-1">
              {state.franchises.map((f) => {
                const def = season.franchises.find((x) => x.id === f.id);
                const purse = Math.max(0, season.purse - f.spent);
                const slots = Math.max(0, season.squadLimit - f.squad.length);
                const isHigh = auction.highBidderId === f.id;
                const isMine = f.id === myFranchise?.id;
                return (
                  <div
                    key={f.id}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border p-1.5",
                      isHigh
                        ? "border-[var(--gold)]/40 bg-[var(--gold)]/5"
                        : isMine
                          ? "border-[var(--lime)]/30 bg-[var(--lime)]/5"
                          : "border-[var(--border)] bg-white/[0.02]",
                    )}
                  >
                    <TeamBadge
                      short={def?.short ?? f.id.toUpperCase()}
                      color={def?.color ?? "#334155"}
                      accent={def?.accent ?? "#94a3b8"}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate text-[10px] font-semibold text-white">
                        {def?.short}
                        {isMine && <span className="text-[8px] text-[var(--lime)]">YOU</span>}
                        {isHigh && <Chip tone="gold">HIGH</Chip>}
                      </p>
                      <p className="text-[9px] text-[var(--muted)]">{f.squad.length} players</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold text-white">{formatCr(purse)}</p>
                      <p className="text-[9px] text-[var(--muted)]">{slots} slots</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel className="p-3">
            <h3 className="px-1 font-display text-base font-bold text-white">Recent sales</h3>
            <div className="mt-2 max-h-44 space-y-1 overflow-y-auto">
              {[...auction.sold].reverse().slice(0, 8).map((s) => {
                const p = season.players.find((x) => x.id === s.playerId);
                const def = season.franchises.find((f) => f.id === s.franchiseId);
                return (
                  <div key={`${s.playerId}-${s.franchiseId}`} className="flex items-center gap-2 rounded-lg bg-white/[0.02] px-2 py-1.5">
                    <span className="flex-1 truncate text-[10px] text-slate-300">
                      {p?.name}
                    </span>
                    <span className="text-[9px] text-[var(--muted)]">{def?.short}</span>
                    <span className="w-12 text-right text-[10px] font-semibold text-[var(--gold)]">
                      {formatCr(s.price)}
                    </span>
                  </div>
                );
              })}
              {auction.sold.length === 0 && (
                <p className="px-1 py-2 text-[10px] text-[var(--muted)]">No sales yet.</p>
              )}
            </div>
          </Panel>

          <Panel className="p-3">
            <div className="flex gap-2">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-[var(--gold)]" />
              <p className="text-[10px] leading-relaxed text-[var(--muted)]">
                AI owners bid on role need, remaining purse, squad slots, venue fit and their own
                strategy. They will not blindly chase expensive players.
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}


function BidControls({
  minBid,
  purse,
  slots,
  overseasFull,
  isHigh,
  expired,
  busy,
  canOpenBid,
  franchiseName,
  onBid,
}: {
  minBid: number;
  purse: number;
  slots: number;
  overseasFull: boolean;
  isHigh: boolean;
  expired: boolean;
  busy: boolean;
  canOpenBid: boolean;
  franchiseName: string;
  onBid: (amount: number) => void;
}) {
  const [amount, setAmount] = useState(String(minBid));
  const amountNum = Number(amount);
  const overPurse = amountNum > purse;

  let blockReason = "";
  if (!canOpenBid) {
    if (slots <= 0) blockReason = "Your squad is full.";
    else if (overseasFull) blockReason = "Overseas quota is full.";
    else if (expired) blockReason = "Bidding clock expired.";
    else blockReason = "You are not owning a franchise in this room.";
  } else if (isHigh) {
    blockReason = "You are already the highest bidder.";
  } else if (expired) {
    blockReason = "Bidding clock expired.";
  } else if (amountNum < minBid) {
    blockReason = `Minimum bid is ${formatCr(minBid)}.`;
  } else if (overPurse) {
    blockReason = "Bid exceeds your remaining purse.";
  }
  const canBid = !blockReason && !busy;

  return (
    <Panel className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lime)]">
            Your bid
          </p>
          <p className="text-[11px] text-[var(--muted)]">
            {franchiseName} · purse {formatCr(purse)} · {slots} slots
          </p>
        </div>
        {isHigh ? <Chip tone="lime">You are highest bidder</Chip> : <Chip>Open bidding</Chip>}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <CircleDollarSign
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              className="input pl-8"
              inputMode="decimal"
              type="number"
              min={minBid}
              max={purse}
              step={0.5}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={!canBid}
            />
          </div>
          <Button onClick={() => onBid(amountNum)} disabled={!canBid}>
            <Gavel size={14} /> Place bid
          </Button>
        </div>
        <div className="flex gap-1.5">
          {[0, 5, 10, 20].map((add) => {
            const value = Math.round((minBid + add) * 10) / 10;
            if (value > purse) return null;
            return (
              <button
                key={add}
                onClick={() => setAmount(String(value))}
                className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-[var(--lime)]/40 hover:text-[var(--lime)]"
              >
                +{add}
              </button>
            );
          })}
        </div>
      </div>
      {blockReason && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300">
          <Info size={12} /> {blockReason}
        </p>
      )}
      <p className="mt-2 text-[10px] text-[var(--muted)]">
        Bids are validated server-side against your purse, squad slots, overseas quota and the
        current increment. The timer is authoritative across all connected owners.
      </p>
    </Panel>
  );
}

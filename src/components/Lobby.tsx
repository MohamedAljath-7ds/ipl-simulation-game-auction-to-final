"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Crown,
  Gavel,
  Info,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import type { PlayerDef } from "@/lib/data/types";
import { currentRating } from "@/lib/engine/ratings";
import { formatCr } from "@/lib/shared";
import { cn } from "@/lib/shared";
import type { ScreenProps } from "./screenTypes";
import { Button, Chip, Panel, PlayerAvatar, SectionHead, TeamBadge } from "./ui";

export default function Lobby({
  season,
  state,
  me,
  onAction,
  busy,
  onViewPlayer,
}: ScreenProps) {
  const myFranchiseId = me?.franchiseId;
  const myDef = season.franchises.find((f) => f.id === myFranchiseId);
  const myFranchise = state.franchises.find((f) => f.id === myFranchiseId);
  const saved = state.retention.submitted[myFranchiseId ?? ""] ?? [];
  const [selected, setSelected] = useState<string[]>(() => [...saved]);
  const [confirmStart, setConfirmStart] = useState(false);
  const myPlayers = useMemo(
    () =>
      (myDef?.shortlist ?? [])
        .map((id) => season.players.find((p) => p.id === id))
        .filter((p): p is PlayerDef => Boolean(p)),
    [season, myDef],
  );

  const retentionCost = selected.reduce(
    (sum, id) => sum + (season.players.find((p) => p.id === id)?.basePrice ?? 0),
    0,
  );
  const purseAfter = season.purse - retentionCost;
  const dirty = JSON.stringify([...selected].sort()) !== JSON.stringify([...saved].sort());

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= season.retentionMax) return prev;
      return [...prev, id];
    });
  }

  async function saveRetention() {
    const res = await onAction("retention", { playerIds: selected });
    if (res.ok) {
      setSelected(selected);
    }
  }

  async function startAuction() {
    const res = await onAction("startAuction", {});
    if (res.ok) setConfirmStart(false);
  }

  const isFull = state.status !== "lobby";
  const invite =
    typeof window !== "undefined"
      ? `${window.location.origin}/?room=${state.code}`
      : `/?room=${state.code}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHead
          eyebrow="Multiplayer lobby"
          title={`Room ${state.code}`}
          subtitle={`IPL ${season.year} · ${state.franchises.filter((f) => !f.isAI).length} human owners · ${state.franchises.filter((f) => f.isAI).length} AI franchises`}
          action={
            <div className="flex flex-wrap gap-2">
              <Chip tone="lime">
                <Users size={12} /> {state.franchises.filter((f) => !f.isAI).length}/10 humans
              </Chip>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    navigator.clipboard?.writeText(invite);
                  }
                }}
              >
                <Copy size={13} /> Copy invite
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        {/* Retention */}
        <Panel className="p-4 sm:p-5">
          {myDef && myFranchise ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <TeamBadge
                    short={myDef.short}
                    color={myDef.color}
                    accent={myDef.accent}
                    size="lg"
                  />
                  <div>
                    <p className="font-display text-xl font-bold text-white">{myDef.name}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {me?.ownerName} · {myFranchise.isAI ? "AI controlled" : "Your franchise"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Chip tone="gold">
                    <Crown size={11} /> Host {me?.isHost ? "you" : ""}
                  </Chip>
                  <Chip>{formatCr(season.purse)} purse</Chip>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[var(--border)] bg-black/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lime)]">
                      Retention shortlist
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                      Choose up to {season.retentionMax} core players to protect before the auction.
                      Retained salary counts against your {formatCr(season.purse)} purse.
                    </p>
                  </div>
                  <Chip tone={selected.length ? "lime" : "default"}>
                    {selected.length}/{season.retentionMax} selected
                  </Chip>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {myPlayers.map((p) => {
                    const isSelected = selected.includes(p.id);
                    const isSaved = saved.includes(p.id);
                    const attr = p.attributes;
                    return (
                      <button
                        key={p.id}
                        onClick={() => !isFull && toggle(p.id)}
                        disabled={isFull}
                        className={cn(
                          "rounded-xl border p-2.5 text-left transition",
                          isSelected
                            ? "border-[var(--lime)]/60 bg-[var(--lime)]/10"
                            : "border-[var(--border)] bg-white/[0.02] hover:border-[var(--border-strong)]",
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <PlayerAvatar player={p} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-semibold text-white">{p.name}</p>
                              {isSaved && <Check size={11} className="shrink-0 text-[var(--lime)]" />}
                            </div>
                            <p className="text-[10px] text-[var(--muted)]">
                              {p.role} · {p.country} · {formatCr(p.basePrice)} base
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-display text-sm font-bold text-white">
                              {currentRating(p, state.dynamicPlayers[p.id])}
                            </p>
                            <p className="text-[9px] text-[var(--muted)]">rating</p>
                          </div>
                        </div>
                        <div className="mt-2 flex gap-2 text-[9px] text-[var(--muted)]">
                          <span>Tech {attr.technique}</span>
                          <span>Pwr {attr.power}</span>
                          <span>Ctrl {attr.control}</span>
                          <span>Spin {attr.spin}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-[var(--muted)]">
                    Retention cost <span className="font-semibold text-white">{formatCr(retentionCost)}</span>
                    {" · "}Purse after retention{" "}
                    <span className={cn("font-semibold", purseAfter < 35 ? "text-amber-300" : "text-white")}>
                      {formatCr(purseAfter)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {dirty && (
                      <Button size="sm" variant="secondary" onClick={saveRetention} disabled={busy}>
                        <Shield size={13} /> Save retention
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelected([])}
                      disabled={selected.length === 0 || isFull}
                    >
                      Clear
                    </Button>
                  </div>
                </div>
                {dirty && (
                  <p className="mt-1.5 text-[10px] text-amber-300">
                    You have unsaved retention changes.
                  </p>
                )}
              </div>

              <div className="mt-4 rounded-xl border border-[var(--border)] bg-white/[0.02] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-white">Ready for the auction?</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      All retention choices lock when the auction starts. Unsaved owners are
                      auto-assigned their best available core players.
                    </p>
                  </div>
                  {!confirmStart ? (
                    <Button onClick={() => setConfirmStart(true)} disabled={isFull || busy}>
                      <Gavel size={15} /> Start auction
                      <ArrowRight size={14} />
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setConfirmStart(false)}>
                        Cancel
                      </Button>
                      <Button size="sm" onClick={startAuction} disabled={busy}>
                        Confirm auction
                      </Button>
                    </div>
                  )}
                </div>
                {confirmStart && (
                  <p className="mt-2 rounded-lg bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">
                    Starting the auction locks retention for every franchise and begins live
                    bidding. Make sure your retention choices are saved.
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-[var(--muted)]">
              You are spectating this room. Switch to an owner session to manage a franchise.
            </p>
          )}
        </Panel>

        {/* Other owners */}
        <Panel className="p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">Franchise owners</h3>
            <Chip>{state.franchises.length} teams</Chip>
          </div>
          <div className="mt-3 space-y-2">
            {state.franchises.map((f) => {
              const def = season.franchises.find((x) => x.id === f.id);
              const retained = state.retention.submitted[f.id];
              const isMine = f.id === myFranchiseId;
              return (
                <div
                  key={f.id}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border p-2",
                    isMine ? "border-[var(--lime)]/40 bg-[var(--lime)]/5" : "border-[var(--border)]",
                  )}
                >
                  <TeamBadge
                    short={def?.short ?? f.id.toUpperCase()}
                    color={def?.color ?? "#334155"}
                    accent={def?.accent ?? "#94a3b8"}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-white">
                      {def?.name ?? f.id}
                    </p>
                    <p className="truncate text-[10px] text-[var(--muted)]">
                      {f.isAI ? `AI · ${f.strategy}` : f.ownerName ?? "Owner"}
                    </p>
                  </div>
                  {isMine ? (
                    <Chip tone="lime">You</Chip>
                  ) : retained ? (
                    <Chip tone="lime">Retained</Chip>
                  ) : (
                    <Chip>Pending</Chip>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex gap-2 rounded-lg bg-[var(--lime)]/5 p-2.5">
            <Info size={14} className="mt-0.5 shrink-0 text-[var(--lime)]" />
            <p className="text-[10px] leading-relaxed text-[var(--muted)]">
              Invite friends with the room code. Each human claims one franchise; all remaining
              franchises are controlled by AI with different bidding strategies.
            </p>
          </div>
        </Panel>
      </div>

      {/* All franchises */}
      <Panel className="p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-white">The ten franchises</h3>
          <Chip tone="gold">
            <Sparkles size={11} /> {season.players.length} player pool
          </Chip>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {state.franchises.map((f) => {
            const def = season.franchises.find((x) => x.id === f.id);
            const venue = season.venues.find((v) => v.id === def?.venueId);
            return (
              <div
                key={f.id}
                className="rounded-xl border border-[var(--border)] bg-white/[0.02] p-2.5"
              >
                <div className="flex items-center gap-2">
                  <TeamBadge
                    short={def?.short ?? f.id.toUpperCase()}
                    color={def?.color ?? "#334155"}
                    accent={def?.accent ?? "#94a3b8"}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-white">
                      {def?.short}
                    </p>
                    <p className="truncate text-[9px] text-[var(--muted)]">{venue?.city}</p>
                  </div>
                </div>
                <p className="mt-1.5 truncate text-[9px] text-[var(--muted)]">
                  {f.isAI ? `AI · ${f.strategy}` : f.ownerName}
                </p>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Feed */}
      <Panel className="p-4">
        <h3 className="font-display text-lg font-bold text-white">Room activity</h3>
        <div className="mt-2 space-y-1.5">
          {state.feed.slice(0, 10).map((f) => (
            <div key={f.id} className="flex items-start gap-2 text-[11px]">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--lime)]" />
              <p className="flex-1 text-[var(--muted)]">{f.message}</p>
              <span className="shrink-0 text-[9px] text-slate-600">
                {new Date(f.ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          ))}
          {state.feed.length === 0 && (
            <p className="text-[11px] text-[var(--muted)]">No activity yet.</p>
          )}
        </div>
      </Panel>
    </div>
  );
}

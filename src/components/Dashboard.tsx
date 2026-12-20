"use client";

import { useMemo } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  CircleDot,
  Gavel,
  MapPin,
  Shield,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import type { PlayerDef, SquadEntry } from "@/lib/data/types";
import { currentRating } from "@/lib/engine/ratings";
import { careerFor, matchScoreLine, pointsTable } from "@/lib/clientStats";
import { cn, formatCr, oversLabel, ROLE_LABEL } from "@/lib/shared";
import type { ScreenProps } from "./screenTypes";
import {
  Button,
  Chip,
  Kpi,
  LiveDot,
  Panel,
  PlayerAvatar,
  SectionHead,
  StatBar,
  TeamBadge,
} from "./ui";

const STAGE_ORDER = { league: 0, q1: 1, elim: 2, q2: 3, final: 4 } as const;

export default function Dashboard({
  season,
  state,
  me,
  onGoTab,
  onViewMatch,
  onViewPlayer,
}: ScreenProps) {
  const myFranchiseId = me?.franchiseId;
  const myDef = season.franchises.find((f) => f.id === myFranchiseId);
  const myFranchise = state.franchises.find((f) => f.id === myFranchiseId);

  const table = useMemo(() => pointsTable(state, season), [state, season]);
  const myRow = table.find((r) => r.franchiseId === myFranchiseId);
  const myPosition = myRow ? table.indexOf(myRow) + 1 : 0;

  const mySquad = useMemo(
    () =>
      (myFranchise?.squad ?? [])
        .map((entry) => ({
          entry,
          player: season.players.find((p) => p.id === entry.playerId),
        }))
        .filter((x): x is { entry: SquadEntry; player: PlayerDef } => Boolean(x.player))
        .sort((a, b) => currentRating(b.player, state.dynamicPlayers[b.player.id]) - currentRating(a.player, state.dynamicPlayers[a.player.id])),
    [myFranchise, season.players, state.dynamicPlayers],
  );

  const myMatches = useMemo(
    () =>
      state.matches.filter(
        (m) =>
          myFranchiseId &&
          (m.homeId === myFranchiseId || m.awayId === myFranchiseId),
      ),
    [state.matches, myFranchiseId],
  );

  const nextMatch = useMemo(() => {
    return myMatches
      .filter((m) => !m.result)
      .sort(
        (a, b) =>
          STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.round - b.round,
      )[0];
  }, [myMatches]);

  const recentResults = useMemo(
    () =>
      myMatches
        .filter((m) => m.result)
        .sort((a, b) => (b.result?.simulatedAt ?? 0) - (a.result?.simulatedAt ?? 0))
        .slice(0, 3),
    [myMatches],
  );

  const opponent =
    nextMatch && myFranchiseId
      ? season.franchises.find((f) => f.id === (nextMatch.homeId === myFranchiseId ? nextMatch.awayId : nextMatch.homeId))
      : undefined;
  const venue = nextMatch
    ? season.venues.find((v) => v.id === nextMatch.venueId)
    : undefined;
  const isHome = nextMatch && myFranchiseId ? nextMatch.homeId === myFranchiseId : false;

  const leaguePlayed = state.matches.filter((m) => m.stage === "league" && m.result).length;
  const roundsComplete = Math.min(9, Math.floor(leaguePlayed / 5));

  if (state.status === "lobby") {
    return (
      <div className="space-y-5">
        <SectionHead
          eyebrow="Pre-season"
          title={`Welcome, ${me?.ownerName ?? "owner"}`}
          subtitle="Your franchise is in the lobby. Retain your core and start the live auction to build your squad."
          action={<Button onClick={() => onGoTab("lobby")}>Go to lobby <ArrowRight size={14} /></Button>}
        />
        <Panel className="relative overflow-hidden p-6">
          <div className="absolute inset-0 pitch-bg opacity-20" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <TeamBadge
                short={myDef?.short ?? "—"}
                color={myDef?.color ?? "#334155"}
                accent={myDef?.accent ?? "#94a3b8"}
                size="xl"
              />
              <div>
                <p className="font-display text-3xl font-extrabold text-white">{myDef?.name}</p>
                <p className="text-xs text-[var(--muted)]">
                  {myDef?.city} · Home at {season.venues.find((v) => v.id === myDef?.venueId)?.name}
                </p>
              </div>
            </div>
            <div className="mt-5 grid max-w-xl gap-2 sm:grid-cols-3">
              <Kpi label="Purse" value={formatCr(season.purse)} />
              <Kpi label="Squad limit" value={String(season.squadLimit)} />
              <Kpi label="Retention" value={`Up to ${season.retentionMax}`} />
            </div>
            <Button className="mt-5" onClick={() => onGoTab("lobby")}>
              Review retention &amp; start auction <ArrowRight size={15} />
            </Button>
          </div>
        </Panel>
      </div>
    );
  }

  if (state.status === "auction") {
    const current = state.auction?.currentPlayerId
      ? season.players.find((p) => p.id === state.auction?.currentPlayerId)
      : undefined;
    return (
      <div className="space-y-5">
        <SectionHead
          eyebrow="Live auction"
          title="The bidding is open"
          subtitle="Every franchise is bidding in the same room. Your decisions directly shape your squad."
          action={<Button onClick={() => onGoTab("auction")}>Enter auction room <ArrowRight size={14} /></Button>}
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel className="p-5 lg:col-span-2">
            <div className="flex items-center gap-3">
              <PlayerAvatar player={current!} size="lg" />
              <div>
                <p className="font-display text-2xl font-bold text-white">{current?.name}</p>
                <p className="text-[11px] text-[var(--muted)]">
                  {current?.role} · {current?.country} · Base {formatCr(current?.basePrice ?? 0)}
                </p>
              </div>
              <Chip tone="lime" className="ml-auto">
                <LiveDot /> Live
              </Chip>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Kpi label="Current bid" value={formatCr(state.auction?.currentBid ?? 0)} tone="gold" />
              <Kpi label="Your purse" value={formatCr(season.purse - (myFranchise?.spent ?? 0))} />
              <Kpi label="Slots left" value={String(Math.max(0, season.squadLimit - (myFranchise?.squad.length ?? 0)))} />
            </div>
            <Button className="mt-4" onClick={() => onGoTab("auction")}>
              Place a bid <Gavel size={15} />
            </Button>
          </Panel>
          <Panel className="p-5">
            <h3 className="font-display text-lg font-bold text-white">Your franchise</h3>
            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-2">
                <TeamBadge short={myDef?.short ?? "—"} color={myDef?.color ?? "#334155"} accent={myDef?.accent ?? "#94a3b8"} size="sm" />
                <span className="text-xs font-semibold text-white">{myDef?.name}</span>
              </div>
              <p className="text-[11px] text-[var(--muted)]">
                {myFranchise?.squad.length} players · {formatCr(myFranchise?.spent ?? 0)} spent
              </p>
              <div className="rounded-lg bg-[var(--lime)]/5 p-2.5">
                <p className="text-[10px] text-[var(--muted)]">
                  Bidding wars are server-side. AI owners bid on role need, budget and venue fit —
                  not just ratings.
                </p>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Team header */}
      <Panel className="relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            background: `radial-gradient(600px 220px at 15% 0%, ${myDef?.color ?? "#334155"}55, transparent 70%)`,
          }}
        />
        <div className="relative p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <TeamBadge
                short={myDef?.short ?? "—"}
                color={myDef?.color ?? "#334155"}
                accent={myDef?.accent ?? "#94a3b8"}
                size="xl"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                    {myDef?.name}
                  </h1>
                  {myPosition > 0 && (
                    <Chip tone={myPosition <= 4 ? "lime" : "default"}>#{myPosition}</Chip>
                  )}
                </div>
                <p className="text-[11px] text-[var(--muted)]">
                  {me?.ownerName} · {myDef?.city} · {state.status === "complete" ? "Season complete" : `IPL ${season.year}`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => onGoTab("match")}>
                <CalendarDays size={13} /> Match Centre
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onGoTab("squad")}>
                <Shield size={13} /> Squads
              </Button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Kpi label="Purse left" value={formatCr(Math.max(0, season.purse - (myFranchise?.spent ?? 0)))} tone="lime" />
            <Kpi label="Slots left" value={String(Math.max(0, season.squadLimit - (myFranchise?.squad.length ?? 0)))} />
            <Kpi label="Squad" value={String(myFranchise?.squad.length ?? 0)} />
            <Kpi label="Points" value={String(myRow?.points ?? 0)} />
            <Kpi label="NRR" value={myRow ? (myRow.nrr >= 0 ? "+" : "") + myRow.nrr.toFixed(3) : "—"} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
            <span className="flex items-center gap-1.5">
              <TrendingUp size={13} className="text-[var(--lime)]" /> Season progress:{" "}
              <span className="font-semibold text-white">{roundsComplete}/9 rounds</span>
            </span>
            <span className="h-1 w-1 rounded-full bg-slate-600" />
            <span>{state.matches.filter((m) => m.result).length} matches played</span>
            <span className="h-1 w-1 rounded-full bg-slate-600" />
            <span>{myFranchise?.retained.length ?? 0} retained</span>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-4">
          {/* Next match */}
          {nextMatch ? (
            <Panel className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Chip tone={nextMatch.stage === "league" ? "default" : "gold"}>
                    {nextMatch.stage === "league" ? `Matchday ${nextMatch.round}` : nextMatch.stage.toUpperCase()}
                  </Chip>
                  <span className="text-[10px] text-[var(--muted)]">
                    {isHome ? "Home" : "Away"} · {venue?.city}
                  </span>
                </div>
                <span className="text-[10px] text-[var(--muted)]">{venue?.name}</span>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <TeamBadge
                      short={season.franchises.find((f) => f.id === (isHome ? myFranchiseId : nextMatch.homeId))?.short ?? "—"}
                      color={season.franchises.find((f) => f.id === (isHome ? myFranchiseId : nextMatch.homeId))?.color ?? "#334155"}
                      accent={season.franchises.find((f) => f.id === (isHome ? myFranchiseId : nextMatch.homeId))?.accent ?? "#94a3b8"}
                      size="md"
                    />
                    <span className="text-xs font-semibold text-white">
                      {season.franchises.find((f) => f.id === (isHome ? myFranchiseId : nextMatch.homeId))?.short}
                    </span>
                  </div>
                  <span className="font-display text-xs font-bold text-[var(--muted)]">VS</span>
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold text-white">
                      {opponent?.short}
                    </span>
                    <TeamBadge short={opponent?.short ?? "—"} color={opponent?.color ?? "#334155"} accent={opponent?.accent ?? "#94a3b8"} size="md" />
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-[var(--border)] bg-black/20 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip>{nextMatch.conditions.surface}</Chip>
                    <Chip>{nextMatch.conditions.weather}</Chip>
                    {!nextMatch.lineups?.[myFranchiseId ?? ""] && (
                      <Chip tone="gold">Lineup pending</Chip>
                    )}
                    {nextMatch.lineupSubmitted?.[opponent?.id ?? ""] && (
                      <Chip tone="lime">Opponent XI in</Chip>
                    )}
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">
                    {nextMatch.conditions.report}
                  </p>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {[
                      { label: "Bounce", value: nextMatch.conditions.bounce },
                      { label: "Spin", value: nextMatch.conditions.spin },
                      { label: "Batting", value: nextMatch.conditions.batting },
                      { label: "Dew", value: nextMatch.conditions.dew },
                    ].map((s) => (
                      <div key={s.label}>
                        <p className="text-[9px] text-[var(--muted)]">{s.label}</p>
                        <div className="stat-track mt-1">
                          <div className="stat-fill" style={{ width: `${s.value}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button onClick={() => onGoTab("match")}>
                    {nextMatch.lineups?.[myFranchiseId ?? ""] ? "Review XI" : "Prepare XI"}
                    <ArrowRight size={14} />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onViewMatch(nextMatch.id)}>
                    Preview
                  </Button>
                </div>
              </div>
            </Panel>
          ) : (
            <Panel className="p-6 text-center">
              <Trophy size={28} className="mx-auto text-[var(--gold)]" />
              <p className="mt-2 font-display text-xl font-bold text-white">No fixtures remaining</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {state.status === "complete"
                  ? "The season is complete. Review the final table and season stats."
                  : "Playoff fixtures are being prepared."}
              </p>
              {state.status === "complete" && (
                <Button className="mt-3" onClick={() => onGoTab("stats")}>
                  Season stats <ArrowRight size={14} />
                </Button>
              )}
            </Panel>
          )}

          {/* Recent results */}
          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Recent results</h3>
              <Button size="sm" variant="ghost" onClick={() => onGoTab("fixtures")}>
                All fixtures <ChevronRight size={13} />
              </Button>
            </div>
            <div className="mt-2 space-y-1.5">
              {recentResults.map((m) => {
                const oppId = m.homeId === myFranchiseId ? m.awayId : m.homeId;
                const opp = season.franchises.find((f) => f.id === oppId);
                const won = m.result?.result.winnerId === myFranchiseId;
                return (
                  <button
                    key={m.id}
                    onClick={() => onViewMatch(m.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg border border-[var(--border)] p-2 text-left hover:border-[var(--border-strong)]"
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold",
                        won ? "bg-[var(--lime)]/15 text-[var(--lime)]" : "bg-red-500/10 text-red-300",
                      )}
                    >
                      {won ? "W" : "L"}
                    </span>
                    <TeamBadge
                      short={opp?.short ?? "—"}
                      color={opp?.color ?? "#334155"}
                      accent={opp?.accent ?? "#94a3b8"}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-white">vs {opp?.short}</p>
                      <p className="truncate text-[9px] text-[var(--muted)]">
                        {matchScoreLine(m)}
                      </p>
                    </div>
                    <span className="text-[9px] text-[var(--muted)]">
                      {m.result?.result.margin ?? ""}
                    </span>
                  </button>
                );
              })}
              {recentResults.length === 0 && (
                <p className="py-4 text-center text-[11px] text-[var(--muted)]">
                  No results yet. The first matchday unlocks the table.
                </p>
              )}
            </div>
          </Panel>

          {/* Squad snapshot */}
          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Core players</h3>
              <Button size="sm" variant="ghost" onClick={() => onGoTab("squad")}>
                Full squad <ChevronRight size={13} />
              </Button>
            </div>
            <div className="mt-2 space-y-1.5">
              {mySquad.slice(0, 5).map(({ player }) => {
                const dyn = state.dynamicPlayers[player.id];
                const career = careerFor(state, player.id);
                return (
                  <button
                    key={player.id}
                    onClick={() => onViewPlayer(player.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg border border-[var(--border)] p-2 text-left hover:border-[var(--border-strong)]"
                  >
                    <PlayerAvatar player={player} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-white">{player.name}</p>
                      <p className="text-[9px] text-[var(--muted)]">
                        {ROLE_LABEL[player.role]} · {career.runs > 0 ? `${career.runs} runs` : ""} {career.wickets > 0 ? `· ${career.wickets} wkts` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-sm font-bold text-white">
                        {currentRating(player, dyn)}
                      </p>
                      <p className="text-[9px] text-[var(--muted)]">form {dyn?.form ?? player.form}</p>
                    </div>
                  </button>
                );
              })}
              {mySquad.length === 0 && (
                <p className="py-4 text-center text-[11px] text-[var(--muted)]">
                  Your squad is being built in the auction.
                </p>
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          {/* Mini table */}
          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Points table</h3>
              <Button size="sm" variant="ghost" onClick={() => onGoTab("table")}>
                Full table <ChevronRight size={13} />
              </Button>
            </div>
            <div className="mt-2 space-y-1">
              {table.slice(0, 5).map((row, i) => (
                <div
                  key={row.franchiseId}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-2 py-1.5",
                    row.franchiseId === myFranchiseId
                      ? "bg-[var(--lime)]/8 ring-1 ring-[var(--lime)]/25"
                      : "bg-white/[0.02]",
                  )}
                >
                  <span className="w-4 text-[10px] font-bold text-[var(--muted)]">{i + 1}</span>
                  <TeamBadge
                    short={row.def.short}
                    color={row.def.color}
                    accent={row.def.accent}
                    size="xs"
                  />
                  <span className="flex-1 truncate text-[10px] font-semibold text-white">
                    {row.def.short}
                  </span>
                  <span className="text-[10px] text-[var(--muted)]">{row.played}P</span>
                  <span className="w-6 text-right text-[10px] font-bold text-white">{row.points}</span>
                  <span className="w-12 text-right text-[9px] text-[var(--muted)]">
                    {row.nrr >= 0 ? "+" : ""}
                    {row.nrr.toFixed(2)}
                  </span>
                </div>
              ))}
              {table.length === 0 && (
                <p className="py-4 text-center text-[11px] text-[var(--muted)]">Pre-season table.</p>
              )}
            </div>
          </Panel>

          {/* Season progress */}
          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Season progress</h3>
              <Chip tone={state.status === "complete" ? "gold" : "lime"}>
                {state.status}
              </Chip>
            </div>
            <div className="mt-3 space-y-2">
              <div>
                <div className="flex justify-between text-[10px] text-[var(--muted)]">
                  <span>League stage</span>
                  <span>{roundsComplete}/9 rounds</span>
                </div>
                <div className="stat-track mt-1">
                  <div className="stat-fill" style={{ width: `${(roundsComplete / 9) * 100}%` }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-[var(--border)] p-2">
                  <p className="text-[9px] text-[var(--muted)]">Playoffs</p>
                  <p className="font-display text-sm font-bold text-white">
                    {state.stage === "league" ? "—" : state.stage.toUpperCase()}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] p-2">
                  <p className="text-[9px] text-[var(--muted)]">Champion</p>
                  <p className="font-display text-sm font-bold text-white">
                    {state.championId ? season.franchises.find((f) => f.id === state.championId)?.short : "—"}
                  </p>
                </div>
              </div>
              {state.championId && (
                <div className="flex items-center gap-2 rounded-lg bg-[var(--gold)]/10 p-2.5">
                  <Trophy size={15} className="text-[var(--gold)]" />
                  <p className="text-[10px] text-amber-200">
                    {season.franchises.find((f) => f.id === state.championId)?.name} are the IPL{" "}
                    {season.year} champions.
                  </p>
                </div>
              )}
            </div>
          </Panel>

          {/* Activity */}
          <Panel className="p-4">
            <h3 className="font-display text-lg font-bold text-white">Activity</h3>
            <div className="mt-2 space-y-1.5">
              {state.feed.slice(0, 6).map((f) => (
                <div key={f.id} className="flex items-start gap-2 text-[10px]">
                  <CircleDot size={11} className="mt-0.5 shrink-0 text-[var(--lime)]" />
                  <p className="flex-1 leading-relaxed text-[var(--muted)]">{f.message}</p>
                </div>
              ))}
              {state.feed.length === 0 && (
                <p className="py-3 text-[11px] text-[var(--muted)]">No activity yet.</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

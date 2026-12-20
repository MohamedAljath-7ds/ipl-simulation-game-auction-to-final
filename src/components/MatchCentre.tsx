"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  ChevronRight,
  CloudSun,
  Lock,
  MapPin,
  Play,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import type { MatchState } from "@/lib/data/types";
import { stageLabel } from "@/lib/engine/tournament";
import { cn, formatDate, oversLabel } from "@/lib/shared";
import type { ScreenProps } from "./screenTypes";
import {
  Button,
  Chip,
  Kpi,
  LiveDot,
  Panel,
  SectionHead,
  TeamBadge,
} from "./ui";
import LineupBuilder from "./LineupBuilder";

function currentStageMatches(state: ScreenProps["state"]): MatchState[] {
  if (state.status === "league") {
    return state.matches.filter((m) => m.stage === "league" && m.round === state.round);
  }
  if (state.status === "playoffs") {
    if (state.stage === "q1") {
      return state.matches.filter((m) => m.stage === "q1" || m.stage === "elim");
    }
    if (state.stage === "q2") return state.matches.filter((m) => m.stage === "q2");
    return state.matches.filter((m) => m.stage === "final");
  }
  if (state.status === "final") return state.matches.filter((m) => m.stage === "final");
  return [];
}

const STAGE_ORDER = { league: 0, q1: 1, elim: 2, q2: 3, final: 4 } as const;

export default function MatchCentre({
  season,
  state,
  me,
  onAction,
  busy,
  onViewMatch,
}: ScreenProps) {
  const myId = me?.franchiseId;
  const myMatches = useMemo(
    () =>
      state.matches
        .filter((m) => myId && (m.homeId === myId || m.awayId === myId))
        .sort(
          (a, b) =>
            STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.round - b.round,
        ),
    [state.matches, myId],
  );

  const nextMatch = useMemo(
    () => myMatches.find((m) => !m.result),
    [myMatches],
  );
  const currentMatches = currentStageMatches(state);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [confirmPlay, setConfirmPlay] = useState(false);
  const [showOpponent, setShowOpponent] = useState(true);

  const activeMatch =
    (activeId ? state.matches.find((m) => m.id === activeId) : null) ??
    nextMatch ??
    currentMatches[0] ??
    [...state.matches].reverse().find((m) => m.result);

  if (!activeMatch) {
    return (
      <div className="space-y-5">
        <SectionHead
          eyebrow="Match Centre"
          title="No fixtures yet"
          subtitle="The league schedule appears after the auction."
          action={
            <Button variant="secondary" onClick={() => onAction("fastForward")} disabled={state.status !== "auction"}>
              Complete auction
            </Button>
          }
        />
        <Panel className="p-8 text-center">
          <CalendarDays size={30} className="mx-auto text-[var(--muted)]" />
          <p className="mt-2 font-display text-xl font-bold text-white">Fixtures are being prepared</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Once the auction completes, all 45 league fixtures are generated.
          </p>
        </Panel>
      </div>
    );
  }

  const homeDef = season.franchises.find((f) => f.id === activeMatch.homeId);
  const awayDef = season.franchises.find((f) => f.id === activeMatch.awayId);
  const venue = season.venues.find((v) => v.id === activeMatch.venueId);
  const isMine = Boolean(myId && (activeMatch.homeId === myId || activeMatch.awayId === myId));
  const oppId = activeMatch.homeId === myId ? activeMatch.awayId : activeMatch.homeId;
  const oppDef = season.franchises.find((f) => f.id === oppId);
  const myFranchise = state.franchises.find((f) => f.id === myId);
  const myLineup = myId ? activeMatch.lineups?.[myId] : undefined;
  const oppLineup = oppId ? activeMatch.lineups?.[oppId] : undefined;
  const oppSubmitted = Boolean(oppId && activeMatch.lineupSubmitted?.[oppId]);
  const bothSubmitted = Object.keys(activeMatch.lineups ?? {}).length >= 2;
  const simulated = activeMatch.status === "simulated";
  const pendingCurrent = currentMatches.some((m) => !m.result);

  const playAction = state.status === "league" ? "simulateRound" : "simulatePlayoff";
  const playLabel =
    state.status === "league"
      ? `Play matchday ${state.round}`
      : state.stage === "q1"
        ? "Play Q1 & Eliminator"
        : state.stage === "q2"
          ? "Play Qualifier 2"
          : "Play the final";

  return (
    <div className="space-y-5">
      <SectionHead
        eyebrow="Match Centre"
        title={state.status === "league" ? `Matchday ${state.round}` : stageLabel(activeMatch.stage)}
        subtitle={`${currentMatches.length} fixtures in this round · ${currentMatches.filter((m) => m.result).length} complete`}
        action={
          <div className="flex flex-wrap gap-2">
            <Chip tone={simulated ? "lime" : "gold"}>
              {simulated ? "Result" : "Upcoming"}
            </Chip>
            {!confirmPlay && (
              <Button
                onClick={() => setConfirmPlay(true)}
                disabled={!pendingCurrent || busy}
              >
                <Play size={14} /> {playLabel}
              </Button>
            )}
          </div>
        }
      />

      {confirmPlay && (
        <Panel className="border-amber-500/30 bg-amber-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber-300" />
              <div>
                <p className="text-xs font-semibold text-white">Simulate {playLabel}?</p>
                <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-[var(--muted)]">
                  Every fixture in this round will be simulated server-side. Any franchise without
                  a submitted XI will have its best-available lineup auto-selected. This cannot be
                  undone.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setConfirmPlay(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={async () => {
                  const focus =
                    currentMatches.find(
                      (m) => myId && (m.homeId === myId || m.awayId === myId),
                    ) ?? currentMatches[0];
                  if (focus) setActiveId(focus.id);
                  const res = await onAction(playAction);
                  if (res.ok) setConfirmPlay(false);
                }}
                disabled={busy}
              >
                Confirm simulation
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {/* Current round fixtures */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {currentMatches.map((m) => {
          const h = season.franchises.find((f) => f.id === m.homeId);
          const a = season.franchises.find((f) => f.id === m.awayId);
          const selected = m.id === activeMatch.id;
          return (
            <button
              key={m.id}
              onClick={() => setActiveId(m.id)}
              className={cn(
                "rounded-xl border p-2.5 text-left transition",
                selected
                  ? "border-[var(--lime)]/50 bg-[var(--lime)]/8"
                  : "border-[var(--border)] bg-white/[0.02] hover:border-[var(--border-strong)]",
              )}
            >
              <div className="flex items-center justify-between">
                <TeamBadge short={h?.short ?? "—"} color={h?.color ?? "#334155"} accent={h?.accent ?? "#94a3b8"} size="xs" />
                <span className="text-[9px] text-[var(--muted)]">vs</span>
                <TeamBadge short={a?.short ?? "—"} color={a?.color ?? "#334155"} accent={a?.accent ?? "#94a3b8"} size="xs" />
              </div>
              <p className="mt-1.5 truncate text-[10px] font-semibold text-white">
                {h?.short} vs {a?.short}
              </p>
              <p className="truncate text-[9px] text-[var(--muted)]">
                {m.result ? m.result.result.margin : season.venues.find((v) => v.id === m.venueId)?.city}
              </p>
              {m.result ? (
                <Chip tone={m.result.result.winnerId === myId ? "lime" : "default"} className="mt-1">
                  {m.result.result.winnerId === myId ? "Won" : "Result"}
                </Chip>
              ) : (
                <Chip className="mt-1">Scheduled</Chip>
              )}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-4">
          {/* Selected match header */}
          <Panel className="overflow-hidden">
            <div className="border-b border-[var(--border)] bg-gradient-to-br from-[#12233a] to-[#08111c] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Chip tone={activeMatch.stage === "league" ? "default" : "gold"}>
                    {stageLabel(activeMatch.stage)} · Round {activeMatch.round}
                  </Chip>
                  {isMine && <Chip tone="lime">Your match</Chip>}
                  {simulated && <Chip tone="lime"><LiveDot /> Complete</Chip>}
                </div>
                <select
                  className="input select max-w-[260px] py-1.5 text-[10px]"
                  value={activeMatch.id}
                  onChange={(e) => setActiveId(e.target.value)}
                >
                  {myMatches.map((m) => {
                    const opp = season.franchises.find(
                      (f) => f.id === (m.homeId === myId ? m.awayId : m.homeId),
                    );
                    return (
                      <option key={m.id} value={m.id}>
                        {stageLabel(m.stage)} R{m.round} vs {opp?.short} —{" "}
                        {m.result ? m.result.result.margin : "upcoming"}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <TeamBadge short={homeDef?.short ?? "—"} color={homeDef?.color ?? "#334155"} accent={homeDef?.accent ?? "#94a3b8"} size="lg" />
                  <div>
                    <p className="text-xs font-semibold text-white">{homeDef?.name}</p>
                    <p className="text-[10px] text-[var(--muted)]">
                      {activeMatch.lineupSubmitted?.[homeDef?.id ?? ""] ? "XI submitted" : "XI pending"}
                    </p>
                  </div>
                </div>
                <span className="font-display text-xs font-bold text-[var(--muted)]">VS</span>
                <div className="flex items-center gap-2.5 text-right">
                  <div>
                    <p className="text-xs font-semibold text-white">{awayDef?.name}</p>
                    <p className="text-[10px] text-[var(--muted)]">
                      {activeMatch.lineupSubmitted?.[awayDef?.id ?? ""] ? "XI submitted" : "XI pending"}
                    </p>
                  </div>
                  <TeamBadge short={awayDef?.short ?? "—"} color={awayDef?.color ?? "#334155"} accent={awayDef?.accent ?? "#94a3b8"} size="lg" />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]">
                <MapPin size={12} /> {venue?.name}, {venue?.city}
                <span className="h-1 w-1 rounded-full bg-slate-600" />
                {activeMatch.homeId === myId ? "Home" : "Away"}
                <span className="h-1 w-1 rounded-full bg-slate-600" />
                {activeMatch.conditions.surface}
              </div>
            </div>

            {simulated && activeMatch.result ? (
              <div className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-xl font-bold text-white">
                      {season.franchises.find((f) => f.id === activeMatch.result!.result.winnerId)?.name}{" "}
                      {activeMatch.result.result.margin}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      {activeMatch.result.toss.winnerId === homeDef?.id ? homeDef?.short : awayDef?.short} won the toss and{" "}
                      {activeMatch.result.toss.decision}
                      {activeMatch.result.result.superOver
                        ? ` · ${activeMatch.result.result.superOver.detail}`
                        : ""}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => onViewMatch(activeMatch.id)}>
                    Full scorecard <ChevronRight size={13} />
                  </Button>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {activeMatch.result.innings.map((inn) => {
                    const team = season.franchises.find((f) => f.id === inn.battingTeamId);
                    return (
                      <div key={inn.battingTeamId} className="rounded-xl border border-[var(--border)] bg-black/20 p-3">
                        <div className="flex items-center justify-between">
                          <TeamBadge short={team?.short ?? "—"} color={team?.color ?? "#334155"} accent={team?.accent ?? "#94a3b8"} size="xs" />
                          <p className="text-[9px] uppercase tracking-wider text-[var(--muted)]">
                            {inn.battingTeamId === activeMatch.homeId ? "1st innings" : "2nd innings"}
                          </p>
                        </div>
                        <p className="font-display mt-1 text-2xl font-extrabold text-white">
                          {inn.runs}/{inn.wickets}
                        </p>
                        <p className="text-[10px] text-[var(--muted)]">
                          {oversLabel(inn.balls)} overs · CRR {(inn.runs / Math.max(inn.balls / 6, 0.1)).toFixed(2)}
                        </p>
                        <div className="mt-2 flex gap-1.5">
                          {inn.phaseScores.map((p) => (
                            <span key={p.phase} className="chip text-[9px]">
                              {p.phase.split(" ")[0]} {p.runs}/{p.wickets}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 rounded-xl border border-[var(--gold)]/25 bg-[var(--gold)]/5 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-[var(--gold)]">Player of the match</p>
                  <p className="mt-1 text-xs font-semibold text-white">{activeMatch.result.pom.name}</p>
                  <p className="text-[10px] text-[var(--muted)]">{activeMatch.result.pom.line}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4 p-4">
                {/* Pitch report */}
                <div className="rounded-xl border border-[var(--border)] bg-black/20 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lime)]">
                        Pitch report
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-white">
                        {activeMatch.conditions.surface}
                      </p>
                    </div>
                    <Chip>
                      <CloudSun size={11} /> {activeMatch.conditions.weather}
                    </Chip>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">
                    {activeMatch.conditions.report}
                  </p>
                  <div className="mt-3 grid grid-cols-5 gap-2">
                    {[
                      { label: "Bounce", value: activeMatch.conditions.bounce },
                      { label: "Pace", value: activeMatch.conditions.pace },
                      { label: "Spin", value: activeMatch.conditions.spin },
                      { label: "Batting", value: activeMatch.conditions.batting },
                      { label: "Dew", value: activeMatch.conditions.dew },
                    ].map((s) => (
                      <div key={s.label}>
                        <p className="text-[9px] text-[var(--muted)]">{s.label}</p>
                        <div className="stat-track mt-1">
                          <div className="stat-fill" style={{ width: `${s.value}%` }} />
                        </div>
                        <p className="mt-0.5 text-[9px] font-semibold text-white">{s.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-white/[0.03] p-2">
                      <p className="text-[9px] text-[var(--muted)]">Straight boundary profile</p>
                      <div className="stat-track mt-1">
                        <div className="stat-fill stat-fill-cool" style={{ width: `${activeMatch.conditions.boundaryStraight}%` }} />
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] p-2">
                      <p className="text-[9px] text-[var(--muted)]">Square boundary profile</p>
                      <div className="stat-track mt-1">
                        <div className="stat-fill stat-fill-cool" style={{ width: `${activeMatch.conditions.boundarySquare}%` }} />
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-[9px] text-slate-500">
                    Conditions are generated per fixture and vary from the typical profile of the venue.
                    Boundary values are game ratings, not official dimensions.
                  </p>
                </div>

                {/* Lineup builder or opponent view */}
                {isMine && myFranchise ? (
                  <div className="rounded-xl border border-[var(--border)] p-3">
                    <LineupBuilder
                      key={`${activeMatch.id}-${myLineup?.submittedAt ?? "none"}-${myFranchise.squad.map((s) => s.playerId).join(",")}`}
                      season={season}
                      state={state}
                      match={activeMatch}
                      franchise={myFranchise}
                      onSubmit={(lineup) =>
                        onAction("submitLineup", { matchId: activeMatch.id, lineup })
                      }
                      busy={busy}
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--border)] p-4 text-center">
                    <Users size={22} className="mx-auto text-[var(--muted)]" />
                    <p className="mt-2 text-xs font-semibold text-white">
                      You are not playing this fixture
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      The current round can still be played from the matchday button above.
                    </p>
                  </div>
                )}

                {/* Opponent lineup */}
                <div className="rounded-xl border border-[var(--border)] bg-black/20 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
                      Opponent lineup
                    </p>
                    {oppLineup && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowOpponent((v) => !v)}
                      >
                        {showOpponent ? "Hide" : "Show"}
                      </Button>
                    )}
                  </div>
                  {oppLineup && bothSubmitted && showOpponent ? (
                    <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {oppLineup.xi.map((id) => {
                        const p = season.players.find((x) => x.id === id);
                        return (
                          <div key={id} className="flex items-center gap-1.5 rounded-md bg-white/[0.03] px-2 py-1">
                            <span className="w-1.5 text-[9px] text-[var(--muted)]">
                              {oppLineup.battingOrder.indexOf(id) + 1}
                            </span>
                            <span className="truncate text-[10px] font-semibold text-white">{p?.name}</span>
                            {id === oppLineup.captain && <span className="text-[8px] text-[var(--gold)]">C</span>}
                            {id === oppLineup.viceCaptain && <span className="text-[8px] text-[var(--muted)]">VC</span>}
                            {id === oppLineup.impactPlayer && <span className="text-[8px] text-[var(--lime)]">IP</span>}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-2 flex items-center gap-2 rounded-lg bg-white/[0.03] p-2.5">
                      <Lock size={13} className="text-[var(--muted)]" />
                      <p className="text-[10px] text-[var(--muted)]">
                        {oppSubmitted
                          ? "Opponent XI submitted and hidden until both teams submit."
                          : "Opponent XI stays hidden until both teams submit their lineups."}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Panel>

          {/* Round results */}
          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {state.status === "league" ? `Matchday ${state.round} results` : `${stageLabel(activeMatch.stage)} results`}
              </h3>
              <Chip>{currentMatches.filter((m) => m.result).length}/{currentMatches.length}</Chip>
            </div>
            <div className="mt-2 space-y-1.5">
              {currentMatches
                .filter((m) => m.result)
                .map((m) => {
                  const h = season.franchises.find((f) => f.id === m.homeId);
                  const a = season.franchises.find((f) => f.id === m.awayId);
                  return (
                    <button
                      key={m.id}
                      onClick={() => onViewMatch(m.id)}
                      className="flex w-full items-center gap-2 rounded-lg border border-[var(--border)] p-2 text-left hover:border-[var(--border-strong)]"
                    >
                      <TeamBadge short={h?.short ?? "—"} color={h?.color ?? "#334155"} accent={h?.accent ?? "#94a3b8"} size="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[10px] font-semibold text-white">
                          {h?.short} vs {a?.short}
                        </p>
                        <p className="truncate text-[9px] text-[var(--muted)]">
                          {m.result!.innings
                            .map((i) => {
                              const t = season.franchises.find((f) => f.id === i.battingTeamId);
                              return `${t?.short} ${i.runs}/${i.wickets} (${oversLabel(i.balls)})`;
                            })
                            .join(" · ")}
                        </p>
                      </div>
                      <span className="text-[9px] text-[var(--muted)]">{m.result!.result.margin}</span>
                      <ChevronRight size={12} className="text-[var(--muted)]" />
                    </button>
                  );
                })}
              {currentMatches.filter((m) => m.result).length === 0 && (
                <p className="py-3 text-center text-[11px] text-[var(--muted)]">
                  No results yet. Submit your XI and play the matchday.
                </p>
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel className="p-4">
            <h3 className="font-display text-lg font-bold text-white">Venue & conditions</h3>
            <div className="mt-2">
              <p className="text-xs font-semibold text-white">{venue?.name}</p>
              <p className="text-[10px] text-[var(--muted)]">{venue?.city} · {venue?.surface}</p>
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">{venue?.notes}</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Kpi label="Bounce" value={activeMatch.conditions.bounce} />
              <Kpi label="Spin" value={activeMatch.conditions.spin} />
              <Kpi label="Batting" value={activeMatch.conditions.batting} />
              <Kpi label="Dew" value={activeMatch.conditions.dew} />
            </div>
            <p className="mt-2 text-[9px] text-slate-500">
              Venue suitability is an influence on performance probabilities, never a guarantee.
            </p>
          </Panel>

          <Panel className="p-4">
            <h3 className="font-display text-lg font-bold text-white">Lineup status</h3>
            <div className="mt-2 space-y-1.5">
              {[homeDef, awayDef].map((d) => {
                if (!d) return null;
                const submitted = activeMatch.lineupSubmitted?.[d.id];
                return (
                  <div key={d.id} className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-2">
                    <TeamBadge short={d.short} color={d.color} accent={d.accent} size="xs" />
                    <span className="flex-1 text-[10px] font-semibold text-white">{d.short}</span>
                    <Chip tone={submitted ? "lime" : "default"}>
                      {submitted ? <ShieldCheck size={11} /> : <Lock size={11} />} {submitted ? "In" : "Pending"}
                    </Chip>
                  </div>
                );
              })}
            </div>
            {!myLineup && isMine && (
              <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-amber-300">
                <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                Your XI is not submitted. The matchday will auto-select one if you do not submit.
              </p>
            )}
          </Panel>

          <Panel className="p-4">
            <h3 className="font-display text-lg font-bold text-white">Match info</h3>
            <div className="mt-2 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Stage</span>
                <span className="font-semibold text-white">{stageLabel(activeMatch.stage)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Round</span>
                <span className="font-semibold text-white">{activeMatch.round}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Weather</span>
                <span className="text-right font-semibold text-white">{activeMatch.conditions.weather}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Surface</span>
                <span className="text-right font-semibold text-white">{activeMatch.conditions.surface}</span>
              </div>
              {simulated && (
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">Played</span>
                  <span className="text-right font-semibold text-white">
                    {activeMatch.result ? formatDate(activeMatch.result.simulatedAt) : "—"}
                  </span>
                </div>
              )}
            </div>
            {state.status === "complete" && (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-[var(--gold)]/10 p-2.5">
                <Trophy size={14} className="text-[var(--gold)]" />
                <p className="text-[10px] text-amber-200">
                  {state.championId
                    ? `${season.franchises.find((f) => f.id === state.championId)?.name} are champions.`
                    : "Season complete."}
                </p>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

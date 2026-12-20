"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  Crown,
  Info,
  Medal,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import type { MatchState, PlayerDef } from "@/lib/data/types";
import { careerFor, franchisePomCount, matchScoreLine, pointsTable, seasonLeaders } from "@/lib/clientStats";
import { stageLabel } from "@/lib/engine/tournament";
import { cn, formatCr, oversLabel, ROLE_COLOR } from "@/lib/shared";
import type { ScreenProps } from "./screenTypes";
import { Button, Chip, Panel, PlayerAvatar, SectionHead, TeamBadge } from "./ui";

/* ------------------------------------------------------------------ */
/* Points table                                                        */
/* ------------------------------------------------------------------ */

export function PointsTable({ season, state, me, onGoTab }: ScreenProps) {
  const table = useMemo(() => pointsTable(state, season), [state, season]);
  const myId = me?.franchiseId;
  const played = table.reduce((a, r) => a + r.played, 0) / 2;
  const top4 = table.slice(0, 4);

  return (
    <div className="space-y-5">
      <SectionHead
        eyebrow="League standings"
        title="Points table"
        subtitle={`Net run rate decides ties. Top four qualify for the playoffs after 45 league matches.`}
        action={<Chip tone={state.status === "complete" ? "gold" : "lime"}>{played}/45 matches</Chip>}
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <Panel className="p-0">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Team</th>
                  <th>P</th>
                  <th>W</th>
                  <th>L</th>
                  <th>T</th>
                  <th>NR</th>
                  <th>Pts</th>
                  <th>NRR</th>
                </tr>
              </thead>
              <tbody>
                {table.map((row, i) => {
                  const mine = row.franchiseId === myId;
                  const qualified = i < 4;
                  return (
                    <tr
                      key={row.franchiseId}
                      className={cn(
                        mine && "bg-[var(--lime)]/[0.06]",
                        qualified && "border-l-2 border-l-[var(--lime)]",
                      )}
                    >
                      <td className="font-semibold text-[var(--muted)]">{i + 1}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <TeamBadge
                            short={row.def.short}
                            color={row.def.color}
                            accent={row.def.accent}
                            size="xs"
                          />
                          <span className="font-semibold text-white">{row.def.short}</span>
                          {mine && <Chip tone="lime" className="text-[9px]">You</Chip>}
                        </div>
                      </td>
                      <td>{row.played}</td>
                      <td>{row.won}</td>
                      <td>{row.lost}</td>
                      <td>{row.tied}</td>
                      <td>{row.noResults}</td>
                      <td className="font-bold text-white">{row.points}</td>
                      <td
                        className={cn(
                          "font-semibold",
                          row.nrr >= 0 ? "text-[var(--lime)]" : "text-red-300",
                        )}
                      >
                        {row.nrr >= 0 ? "+" : ""}
                        {row.nrr.toFixed(3)}
                      </td>
                    </tr>
                  );
                })}
                {table.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-6 text-center text-[var(--muted)]">
                      The table unlocks after the first matchday.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="p-4">
            <h3 className="font-display text-lg font-bold text-white">
              {state.status === "league" ? "Projected playoff places" : "Playoff picture"}
            </h3>
            {top4.length === 4 ? (
              <div className="mt-2 space-y-2">
                <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-2">
                  <TeamBadge short={top4[0].def.short} color={top4[0].def.color} accent={top4[0].def.accent} size="xs" />
                  <span className="flex-1 text-[10px] font-semibold text-white">{top4[0].def.short}</span>
                  <Chip tone="lime">Q1</Chip>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-2">
                  <TeamBadge short={top4[1].def.short} color={top4[1].def.color} accent={top4[1].def.accent} size="xs" />
                  <span className="flex-1 text-[10px] font-semibold text-white">{top4[1].def.short}</span>
                  <Chip tone="lime">Q1</Chip>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-2">
                  <TeamBadge short={top4[2].def.short} color={top4[2].def.color} accent={top4[2].def.accent} size="xs" />
                  <span className="flex-1 text-[10px] font-semibold text-white">{top4[2].def.short}</span>
                  <Chip>Eliminator</Chip>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-2">
                  <TeamBadge short={top4[3].def.short} color={top4[3].def.color} accent={top4[3].def.accent} size="xs" />
                  <span className="flex-1 text-[10px] font-semibold text-white">{top4[3].def.short}</span>
                  <Chip>Eliminator</Chip>
                </div>
                <p className="text-[10px] text-[var(--muted)]">
                  Q1: 1st vs 2nd · Eliminator: 3rd vs 4th · Qualifier 2: loser Q1 vs winner
                  Eliminator · Final: winner Q1 vs winner Q2.
                </p>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-[var(--muted)]">Playoff places will appear as matches are completed.</p>
            )}
          </Panel>

          <Panel className="p-4">
            <div className="flex gap-2">
              <Info size={14} className="mt-0.5 shrink-0 text-[var(--gold)]" />
              <div>
                <p className="text-[11px] font-semibold text-white">Net Run Rate</p>
                <p className="mt-1 text-[10px] leading-relaxed text-[var(--muted)]">
                  NRR = runs scored per over − runs conceded per over. An all-out innings counts as
                  20 overs. Points: win 2, tie + Super Over win 2 / loss 1.
                </p>
              </div>
            </div>
          </Panel>

          {state.championId && (
            <Panel className="p-4">
              <div className="flex items-center gap-2">
                <Trophy size={16} className="text-[var(--gold)]" />
                <p className="text-xs font-semibold text-white">
                  {season.franchises.find((f) => f.id === state.championId)?.name}
                </p>
              </div>
              <p className="mt-1 text-[10px] text-[var(--muted)]">
                IPL {season.year} champions
              </p>
              <Button size="sm" className="mt-2" onClick={() => onGoTab("playoffs")}>
                View bracket <ChevronRight size={13} />
              </Button>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fixtures & results                                                  */
/* ------------------------------------------------------------------ */

export function Fixtures({ season, state, me, onViewMatch }: ScreenProps) {
  const [filter, setFilter] = useState<"all" | "mine" | "completed" | "upcoming">("all");
  const myId = me?.franchiseId;

  const matches = useMemo(() => {
    return state.matches.filter((m) => {
      if (filter === "mine" && myId && m.homeId !== myId && m.awayId !== myId) return false;
      if (filter === "completed" && !m.result) return false;
      if (filter === "upcoming" && m.result) return false;
      return true;
    });
  }, [state.matches, filter, myId]);

  const leagueRounds = useMemo(() => {
    const rounds = new Set<number>();
    for (const m of matches) if (m.stage === "league") rounds.add(m.round);
    return [...rounds].sort((a, b) => a - b);
  }, [matches]);

  const playoffStages = useMemo(() => {
    const stages = new Set<string>();
    for (const m of matches) if (m.stage !== "league") stages.add(m.stage);
    return [...stages];
  }, [matches]);

  const myCompleted = state.matches.filter(
    (m) => m.result && myId && (m.homeId === myId || m.awayId === myId),
  ).length;

  return (
    <div className="space-y-5">
      <SectionHead
        eyebrow="Fixtures & results"
        title="The full schedule"
        subtitle="Every league fixture and playoff match, with scorecards from the same simulation."
        action={<Chip><CalendarDays size={11} /> {matches.length} shown</Chip>}
      />

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "mine", "completed", "upcoming"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-[11px] font-semibold capitalize",
              filter === f
                ? "border-[var(--lime)]/50 bg-[var(--lime)]/10 text-[var(--lime)]"
                : "border-[var(--border)] text-[var(--muted)] hover:text-white",
            )}
          >
            {f}
          </button>
        ))}
        {myCompleted > 0 && <Chip tone="lime">My record: {myCompleted} played</Chip>}
      </div>

      {leagueRounds.map((round) => {
        const roundMatches = matches.filter((m) => m.stage === "league" && m.round === round);
        if (!roundMatches.length) return null;
        return (
          <div key={round}>
            <div className="mb-2 flex items-center gap-2">
              <h3 className="font-display text-lg font-bold text-white">Matchday {round}</h3>
              <Chip>{roundMatches.filter((m) => m.result).length}/{roundMatches.length} complete</Chip>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {roundMatches.map((m) => (
                <FixtureCard
                  key={m.id}
                  match={m}
                  season={season}
                  myId={myId}
                  onViewMatch={onViewMatch}
                />
              ))}
            </div>
          </div>
        );
      })}

      {playoffStages.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-2">
            <h3 className="font-display text-lg font-bold text-white">Playoffs</h3>
            <Chip tone="gold"><Trophy size={11} /> Knockout</Chip>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {matches
              .filter((m) => m.stage !== "league")
              .map((m) => (
                <FixtureCard
                  key={m.id}
                  match={m}
                  season={season}
                  myId={myId}
                  onViewMatch={onViewMatch}
                />
              ))}
          </div>
        </div>
      )}

      {matches.length === 0 && (
        <Panel className="p-8 text-center">
          <CalendarDays size={28} className="mx-auto text-[var(--muted)]" />
          <p className="mt-2 font-display text-xl font-bold text-white">No fixtures match</p>
          <p className="mt-1 text-xs text-[var(--muted)]">Try a different filter.</p>
        </Panel>
      )}
    </div>
  );
}

function FixtureCard({
  match,
  season,
  myId,
  onViewMatch,
}: {
  match: MatchState;
  season: ScreenProps["season"];
  myId?: string;
  onViewMatch: (id: string) => void;
}) {
  const h = season.franchises.find((f) => f.id === match.homeId);
  const a = season.franchises.find((f) => f.id === match.awayId);
  const venue = season.venues.find((v) => v.id === match.venueId);
  const mine = Boolean(myId && (match.homeId === myId || match.awayId === myId));
  const won = match.result?.result.winnerId === myId;

  return (
    <button
      onClick={() => onViewMatch(match.id)}
      className="panel panel-hover p-3 text-left"
    >
      <div className="flex items-center justify-between">
        <span className="text-[9px] uppercase tracking-wider text-[var(--muted)]">
          {stageLabel(match.stage)} · R{match.round}
        </span>
        {mine && match.result && (
          <span
            className={cn(
              "flex h-5 w-5 items-center justify-center rounded-md text-[9px] font-bold",
              won ? "bg-[var(--lime)]/15 text-[var(--lime)]" : "bg-red-500/10 text-red-300",
            )}
          >
            {won ? "W" : "L"}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <TeamBadge short={h?.short ?? "—"} color={h?.color ?? "#334155"} accent={h?.accent ?? "#94a3b8"} size="xs" />
        <span className="text-[10px] font-semibold text-white">{h?.short}</span>
        <span className="text-[9px] text-[var(--muted)]">vs</span>
        <TeamBadge short={a?.short ?? "—"} color={a?.color ?? "#334155"} accent={a?.accent ?? "#94a3b8"} size="xs" />
        <span className="text-[10px] font-semibold text-white">{a?.short}</span>
      </div>
      <p className="mt-1.5 truncate text-[10px] text-[var(--muted)]">
        {venue?.name} · {venue?.city}
      </p>
      {match.result ? (
        <>
          <p className="mt-1 truncate text-[9px] text-slate-300">
            {match.result.innings
              .map((inn) => {
                const t = season.franchises.find((f) => f.id === inn.battingTeamId);
                return `${t?.short} ${inn.runs}/${inn.wickets} (${oversLabel(inn.balls)})`;
              })
              .join(" · ")}
          </p>
          <p className="mt-0.5 text-[9px] font-semibold text-[var(--lime)]">
            {match.result.result.margin}
          </p>
        </>
      ) : (
        <p className="mt-1 text-[9px] text-[var(--muted)]">Scheduled</p>
      )}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Playoffs                                                            */
/* ------------------------------------------------------------------ */

export function Playoffs({ season, state, me, onGoTab, onViewMatch }: ScreenProps) {
  const q1 = state.matches.find((m) => m.stage === "q1");
  const elim = state.matches.find((m) => m.stage === "elim");
  const q2 = state.matches.find((m) => m.stage === "q2");
  const final = state.matches.find((m) => m.stage === "final");
  const myId = me?.franchiseId;
  const table = useMemo(() => pointsTable(state, season), [state, season]);

  const q1Loser = q1?.result
    ? q1.result.result.winnerId === q1.homeId
      ? q1.awayId
      : q1.homeId
    : undefined;
  const elimWinner = elim?.result?.result.winnerId;
  const q1Winner = q1?.result?.result.winnerId;
  const q2Winner = q2?.result?.result.winnerId;

  const bracket = [
    { label: "Qualifier 1", match: q1, homeId: q1?.homeId, awayId: q1?.awayId, hint: "1st vs 2nd" },
    { label: "Eliminator", match: elim, homeId: elim?.homeId, awayId: elim?.awayId, hint: "3rd vs 4th" },
    {
      label: "Qualifier 2",
      match: q2,
      homeId: q2?.homeId ?? q1Loser,
      awayId: q2?.awayId ?? elimWinner,
      hint: "Loser Q1 vs winner Eliminator",
    },
    {
      label: "Final",
      match: final,
      homeId: final?.homeId ?? q1Winner,
      awayId: final?.awayId ?? q2Winner,
      hint: "Winner Q1 vs winner Q2",
    },
  ];

  const pending = bracket.find((b) => b.match && !b.match.result);
  const myPending =
    pending?.match && myId && (pending.match.homeId === myId || pending.match.awayId === myId);

  return (
    <div className="space-y-5">
      <SectionHead
        eyebrow="Knockout stage"
        title="The playoffs"
        subtitle="Qualifier 1, Eliminator, Qualifier 2 and the final. Ties are decided by Super Over."
        action={
          myPending ? (
            <Button onClick={() => onGoTab("match")}>
              Prepare your XI <ChevronRight size={14} />
            </Button>
          ) : (
            <Chip tone="gold"><Trophy size={11} /> {state.status === "complete" ? "Complete" : "In progress"}</Chip>
          )
        }
      />

      {state.championId && (
        <Panel className="relative overflow-hidden">
          <div className="absolute inset-0 trophy-bg opacity-25" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#05090f] via-[#05090f]/85 to-transparent" />
          <div className="relative p-5 sm:p-6">
            <Chip tone="gold"><Crown size={11} /> Champions</Chip>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-white">
              {season.franchises.find((f) => f.id === state.championId)?.name}
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              IPL {season.year} champions · Final won by{" "}
              {final?.result?.result.margin ?? "—"}
            </p>
            {final && (
              <Button size="sm" className="mt-3" variant="secondary" onClick={() => onViewMatch(final.id)}>
                View final scorecard <ChevronRight size={13} />
              </Button>
            )}
          </div>
        </Panel>
      )}

      <div className="grid gap-3 lg:grid-cols-4">
        {bracket.map((b) => {
          const h = season.franchises.find((f) => f.id === b.homeId);
          const a = season.franchises.find((f) => f.id === b.awayId);
          const wonHome = b.match?.result?.result.winnerId === b.match?.homeId;
          return (
            <Panel key={b.label} className="p-3">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--lime)]">
                  {b.label}
                </p>
                {b.match?.result && <Chip tone="lime">Done</Chip>}
              </div>
              <p className="mt-0.5 text-[9px] text-[var(--muted)]">{b.hint}</p>
              <div className="mt-2 space-y-1.5">
                {[
                  { id: b.homeId, winner: wonHome },
                  { id: b.awayId, winner: b.match?.result?.result.winnerId === b.match?.awayId },
                ].map((t, i) => {
                  const def = season.franchises.find((f) => f.id === t.id);
                  return (
                    <div
                      key={i}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border p-1.5",
                        t.winner ? "border-[var(--lime)]/30 bg-[var(--lime)]/5" : "border-[var(--border)]",
                      )}
                    >
                      <TeamBadge
                        short={def?.short ?? "TBD"}
                        color={def?.color ?? "#334155"}
                        accent={def?.accent ?? "#94a3b8"}
                        size="xs"
                      />
                      <span className="flex-1 truncate text-[10px] font-semibold text-white">
                        {def?.short ?? "To be decided"}
                      </span>
                      {t.winner && <Crown size={11} className="text-[var(--gold)]" />}
                    </div>
                  );
                })}
              </div>
              {b.match?.result ? (
                <button
                  onClick={() => onViewMatch(b.match!.id)}
                  className="mt-2 text-[9px] font-semibold text-[var(--lime)] hover:underline"
                >
                  {b.match.result.result.margin} · view scorecard
                </button>
              ) : (
                <p className="mt-2 text-[9px] text-[var(--muted)]">
                  {b.match ? "Awaiting lineup / simulation" : "Awaiting previous result"}
                </p>
              )}
            </Panel>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Panel className="p-4">
          <h3 className="font-display text-lg font-bold text-white">League top four</h3>
          <div className="mt-2 space-y-1">
            {table.slice(0, 4).map((row, i) => (
              <div key={row.franchiseId} className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-2">
                <span className="w-4 text-[10px] font-bold text-[var(--muted)]">{i + 1}</span>
                <TeamBadge short={row.def.short} color={row.def.color} accent={row.def.accent} size="xs" />
                <span className="flex-1 text-[10px] font-semibold text-white">{row.def.name}</span>
                <span className="text-[10px] text-[var(--muted)]">{row.points} pts</span>
                <span className="text-[9px] text-[var(--muted)]">{row.nrr >= 0 ? "+" : ""}{row.nrr.toFixed(2)}</span>
              </div>
            ))}
            {table.length === 0 && (
              <p className="py-3 text-[11px] text-[var(--muted)]">League standings not available yet.</p>
            )}
          </div>
        </Panel>

        <Panel className="p-4">
          <h3 className="font-display text-lg font-bold text-white">How qualification works</h3>
          <div className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-[var(--muted)]">
            <p>
              <span className="font-semibold text-white">Qualifier 1:</span> 1st vs 2nd. Winner
              advances to the final; loser to Qualifier 2.
            </p>
            <p>
              <span className="font-semibold text-white">Eliminator:</span> 3rd vs 4th. Winner
              advances to Qualifier 2.
            </p>
            <p>
              <span className="font-semibold text-white">Qualifier 2:</span> loser of Q1 vs winner of
              the Eliminator. Winner reaches the final.
            </p>
            <p>
              <span className="font-semibold text-white">Final:</span> winner of Q1 vs winner of Q2.
            </p>
            <p className="flex items-start gap-1.5">
              <Info size={11} className="mt-0.5 shrink-0 text-[var(--gold)]" />
              Matches are simulated server-side. Submit your XI before playing a knockout round.
            </p>
          </div>
          {pending?.match && (
            <Button size="sm" className="mt-3" onClick={() => onGoTab("match")}>
              Open match centre <ChevronRight size={13} />
            </Button>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Season stats                                                        */
/* ------------------------------------------------------------------ */

function LeaderList({
  title,
  leaders,
  icon,
  onViewPlayer,
}: {
  title: string;
  leaders: { player: PlayerDef; value: number; line: string }[];
  icon: React.ReactNode;
  onViewPlayer: (id: string) => void;
}) {
  return (
    <Panel className="p-4">
      <div className="flex items-center gap-2">
        <span className="text-[var(--lime)]">{icon}</span>
        <h3 className="font-display text-lg font-bold text-white">{title}</h3>
      </div>
      <div className="mt-2 space-y-1">
        {leaders.slice(0, 6).map((l, i) => (
          <button
            key={l.player.id}
            onClick={() => onViewPlayer(l.player.id)}
            className="flex w-full items-center gap-2 rounded-lg border border-[var(--border)] p-1.5 text-left hover:border-[var(--border-strong)]"
          >
            <span className="w-3 text-[10px] font-bold text-[var(--muted)]">{i + 1}</span>
            <PlayerAvatar player={l.player} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-semibold text-white">{l.player.name}</p>
              <p className="truncate text-[9px] text-[var(--muted)]">{l.line}</p>
            </div>
            <span className="font-display text-sm font-bold text-[var(--gold)]">
              {l.value.toFixed(2)}
            </span>
          </button>
        ))}
        {leaders.length === 0 && (
          <p className="py-3 text-[11px] text-[var(--muted)]">No stats recorded yet.</p>
        )}
      </div>
    </Panel>
  );
}

export function SeasonStats({ season, state, me, onViewPlayer, onGoTab }: ScreenProps) {
  const leaders = useMemo(() => seasonLeaders(state, season), [state, season]);
  const myId = me?.franchiseId;
  const mySquad = state.franchises.find((f) => f.id === myId)?.squad ?? [];
  const myCareers = mySquad.map((s) => ({
    player: season.players.find((p) => p.id === s.playerId),
    career: careerFor(state, s.playerId),
  })).filter((x): x is { player: PlayerDef; career: ReturnType<typeof careerFor> } => Boolean(x.player));
  const myRuns = myCareers.reduce((a, x) => a + x.career.runs, 0);
  const myWickets = myCareers.reduce((a, x) => a + x.career.wickets, 0);
  const myPom = myId ? franchisePomCount(state, myId) : 0;
  const bestBatter = [...myCareers].sort((a, b) => b.career.runs - a.career.runs)[0];
  const bestBowler = [...myCareers].sort((a, b) => b.career.wickets - a.career.wickets)[0];

  const pomLeaders = leaders.pom.map((p) => ({
    player: p.player,
    value: p.count,
    line: `${p.count} player of the match awards`,
  }));

  return (
    <div className="space-y-5">
      <SectionHead
        eyebrow="Season statistics"
        title="The numbers that matter"
        subtitle="Leaders are computed from the same simulated scorecards used by the tournament."
        action={<Chip tone="lime"><BarChart3 size={11} /> Live</Chip>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <LeaderList title="Most runs" leaders={leaders.runs} icon={<Sparkles size={15} />} onViewPlayer={onViewPlayer} />
        <LeaderList title="Most wickets" leaders={leaders.wickets} icon={<Medal size={15} />} onViewPlayer={onViewPlayer} />
        <LeaderList title="Best strike rate" leaders={leaders.strikeRate} icon={<BarChart3 size={15} />} onViewPlayer={onViewPlayer} />
        <LeaderList title="Best economy" leaders={leaders.economy} icon={<Shield size={15} />} onViewPlayer={onViewPlayer} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel className="p-4">
          <h3 className="font-display text-lg font-bold text-white">Player of the match</h3>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {pomLeaders.map((p, i) => (
              <button
                key={p.player.id}
                onClick={() => onViewPlayer(p.player.id)}
                className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-2 text-left hover:border-[var(--border-strong)]"
              >
                <PlayerAvatar player={p.player} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-semibold text-white">{p.player.name}</p>
                  <p className="text-[9px] text-[var(--muted)]">{p.line}</p>
                </div>
                <Chip tone="gold">{i + 1}</Chip>
              </button>
            ))}
            {pomLeaders.length === 0 && (
              <p className="py-3 text-[11px] text-[var(--muted)]">No awards yet.</p>
            )}
          </div>
        </Panel>

        <Panel className="p-4">
          <h3 className="font-display text-lg font-bold text-white">My franchise</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-[var(--border)] p-2">
              <p className="text-[9px] text-[var(--muted)]">Squad runs</p>
              <p className="font-display text-xl font-bold text-white">{myRuns}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-2">
              <p className="text-[9px] text-[var(--muted)]">Squad wickets</p>
              <p className="font-display text-xl font-bold text-white">{myWickets}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-2">
              <p className="text-[9px] text-[var(--muted)]">POM awards</p>
              <p className="font-display text-xl font-bold text-[var(--gold)]">{myPom}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-2">
              <p className="text-[9px] text-[var(--muted)]">Squad size</p>
              <p className="font-display text-xl font-bold text-white">{mySquad.length}</p>
            </div>
          </div>
          <div className="mt-2 space-y-1">
            {bestBatter?.player && (
              <p className="text-[10px] text-[var(--muted)]">
                Top batter: <span className="font-semibold text-white">{bestBatter.player.name}</span> ·{" "}
                {bestBatter.career.runs} runs
              </p>
            )}
            {bestBowler?.player && (
              <p className="text-[10px] text-[var(--muted)]">
                Top bowler: <span className="font-semibold text-white">{bestBowler.player.name}</span> ·{" "}
                {bestBowler.career.wickets} wickets
              </p>
            )}
          </div>
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => onGoTab("squad")}>
            Open squad <Users size={13} />
          </Button>
        </Panel>
      </div>

      <Panel className="p-4">
        <div className="flex gap-2">
          <Info size={14} className="mt-0.5 shrink-0 text-[var(--gold)]" />
          <p className="text-[11px] leading-relaxed text-[var(--muted)]">
            {season.notice} All statistics on this screen are generated by the in-game simulation
            engine and are not official BCCI records.
          </p>
        </div>
      </Panel>
    </div>
  );
}

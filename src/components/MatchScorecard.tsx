"use client";

import { useState } from "react";
import {
  CalendarDays,
  CloudSun,
  Info,
  MapPin,
  Trophy,
  Users,
} from "lucide-react";
import type { RoomState, SeasonDef } from "@/lib/data/types";
import { cn, formatDate, oversLabel, runRate } from "@/lib/shared";
import { Chip, Kpi, Modal, Panel, TeamBadge } from "./ui";

export default function MatchScorecard({
  season,
  state,
  matchId,
  onClose,
}: {
  season: SeasonDef;
  state: RoomState;
  matchId: string | null;
  onClose: () => void;
}) {
  const [inningsIndex, setInningsIndex] = useState(0);
  const match = matchId ? state.matches.find((m) => m.id === matchId) : undefined;
  const open = Boolean(matchId && match);

  if (!open || !match) return null;

  const homeDef = season.franchises.find((f) => f.id === match.homeId);
  const awayDef = season.franchises.find((f) => f.id === match.awayId);
  const venue = season.venues.find((v) => v.id === match.venueId);
  const result = match.result;
  const inn = result?.innings[Math.min(inningsIndex, (result?.innings.length ?? 1) - 1)];
  const battingTeam = inn ? season.franchises.find((f) => f.id === inn.battingTeamId) : undefined;
  const bowlingTeam = inn ? season.franchises.find((f) => f.id === inn.bowlingTeamId) : undefined;

  const batting = inn?.batting ?? [];
  const bowling = inn?.bowling ?? [];
  const fow = inn?.fow ?? [];
  const partnerships = inn?.partnerships ?? [];
  const phaseScores = inn?.phaseScores ?? [];

  const nameOf = (id: string) => season.players.find((p) => p.id === id)?.name ?? id;

  return (
    <Modal open={open} onClose={onClose} title={match.stage === "final" ? "The Final" : "Match scorecard"} wide>
      {/* Match header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <TeamBadge short={homeDef?.short ?? "—"} color={homeDef?.color ?? "#334155"} accent={homeDef?.accent ?? "#94a3b8"} size="md" />
            <div>
              <p className="text-xs font-semibold text-white">{homeDef?.short}</p>
              <p className="text-[9px] text-[var(--muted)]">Home</p>
            </div>
          </div>
          <span className="font-display text-sm font-bold text-[var(--muted)]">VS</span>
          <div className="flex items-center gap-2">
            <TeamBadge short={awayDef?.short ?? "—"} color={awayDef?.color ?? "#334155"} accent={awayDef?.accent ?? "#94a3b8"} size="md" />
            <div>
              <p className="text-xs font-semibold text-white">{awayDef?.short}</p>
              <p className="text-[9px] text-[var(--muted)]">Away</p>
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-[var(--muted)]">{venue?.name}, {venue?.city}</p>
          <p className="text-[10px] text-[var(--muted)]">
            {result ? formatDate(result.simulatedAt) : "Not played"}
          </p>
          <Chip className="mt-1">{match.stage.toUpperCase()} · R{match.round}</Chip>
        </div>
      </div>

      {result ? (
        <>
          {/* Result banner */}
          <div className="mt-4 rounded-xl border border-[var(--lime)]/25 bg-[var(--lime)]/5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-display text-xl font-bold text-white">
                  {season.franchises.find((f) => f.id === result.result.winnerId)?.name} {result.result.margin}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                  Toss: {season.franchises.find((f) => f.id === result.toss.winnerId)?.short} won the toss and {result.toss.decision}
                  {result.result.superOver ? ` · ${result.result.superOver.detail}` : ""}
                </p>
              </div>
              <div className="rounded-lg bg-[var(--gold)]/10 px-3 py-2 text-right">
                <p className="text-[9px] uppercase tracking-wider text-[var(--gold)]">Player of the match</p>
                <p className="text-xs font-semibold text-white">{result.pom.name}</p>
                <p className="text-[9px] text-[var(--muted)]">{result.pom.line}</p>
              </div>
            </div>
          </div>

          {/* Innings tabs */}
          <div className="mt-4 flex gap-2">
            {result.innings.map((i, idx) => {
              const t = season.franchises.find((f) => f.id === i.battingTeamId);
              const active = idx === Math.min(inningsIndex, result.innings.length - 1);
              return (
                <button
                  key={idx}
                  onClick={() => setInningsIndex(idx)}
                  className={cn(
                    "flex-1 rounded-xl border p-2.5 text-left transition",
                    active
                      ? "border-[var(--lime)]/50 bg-[var(--lime)]/8"
                      : "border-[var(--border)] bg-white/[0.02]",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
                      {idx === 0 ? "1st innings" : "2nd innings"}
                    </span>
                    <TeamBadge short={t?.short ?? "—"} color={t?.color ?? "#334155"} accent={t?.accent ?? "#94a3b8"} size="xs" />
                  </div>
                  <p className="font-display mt-1 text-xl font-extrabold text-white">
                    {i.runs}/{i.wickets}
                  </p>
                  <p className="text-[9px] text-[var(--muted)]">
                    {oversLabel(i.balls)} overs · {i.battingTeamId === match.homeId ? homeDef?.short : awayDef?.short}
                  </p>
                </button>
              );
            })}
          </div>

          {inn && (
            <>
              {/* Score summary */}
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Kpi label="Score" value={`${inn.runs}/${inn.wickets}`} tone="gold" />
                <Kpi label="Overs" value={oversLabel(inn.balls)} />
                <Kpi label="CRR" value={runRate(inn.runs, inn.balls)} />
                <Kpi label="Extras" value={inn.extras} />
              </div>
              {inn.target !== undefined && (
                <p className="mt-2 text-[10px] text-[var(--muted)]">
                  Target {inn.target} · {inn.runs >= inn.target ? "target achieved" : `${inn.target - inn.runs} runs short`}
                </p>
              )}

              {/* Phase split */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                {phaseScores.map((p) => (
                  <div key={p.phase} className="rounded-lg border border-[var(--border)] bg-black/20 p-2">
                    <p className="text-[9px] uppercase tracking-wider text-[var(--muted)]">{p.phase}</p>
                    <p className="font-display text-lg font-bold text-white">
                      {p.runs}/{p.wickets}
                    </p>
                    <p className="text-[9px] text-[var(--muted)]">{p.overs} overs</p>
                  </div>
                ))}
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {inn.topPerformers.batting.map((t) => (
                  <Chip key={t} tone="lime">{t}</Chip>
                ))}
                {inn.topPerformers.bowling.map((t) => (
                  <Chip key={t} tone="gold">{t}</Chip>
                ))}
              </div>

              {/* Batting */}
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-lg font-bold text-white">
                    Batting · {battingTeam?.name}
                  </h4>
                  <Chip>{batting.filter((b) => !b.dnb).length} batted</Chip>
                </div>
                <div className="table-scroll mt-2 rounded-lg border border-[var(--border)]">
                  <table>
                    <thead>
                      <tr>
                        <th>Batter</th>
                        <th>Dismissal</th>
                        <th>R</th>
                        <th>B</th>
                        <th>4s</th>
                        <th>6s</th>
                        <th>SR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batting.map((b) => (
                        <tr key={b.playerId} className={b.dnb ? "opacity-45" : ""}>
                          <td className="font-semibold text-white">{b.name}</td>
                          <td className="max-w-[180px] truncate text-[var(--muted)]">
                            {b.dnb ? "did not bat" : b.out ? b.dismissal : "not out"}
                          </td>
                          <td className="font-bold text-white">{b.runs}</td>
                          <td>{b.balls}</td>
                          <td>{b.fours}</td>
                          <td>{b.sixes}</td>
                          <td>{b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bowling */}
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-lg font-bold text-white">
                    Bowling · {bowlingTeam?.name}
                  </h4>
                  <Chip>{bowling.length} bowlers</Chip>
                </div>
                <div className="table-scroll mt-2 rounded-lg border border-[var(--border)]">
                  <table>
                    <thead>
                      <tr>
                        <th>Bowler</th>
                        <th>O</th>
                        <th>R</th>
                        <th>W</th>
                        <th>Econ</th>
                        <th>Dots</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bowling.map((b) => (
                        <tr key={b.playerId}>
                          <td className="font-semibold text-white">{b.name}</td>
                          <td>{oversLabel(b.balls)}</td>
                          <td>{b.runs}</td>
                          <td className="font-bold text-white">{b.wickets}</td>
                          <td>{b.balls > 0 ? (b.runs / (b.balls / 6)).toFixed(2) : "—"}</td>
                          <td>{b.dots}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* FOW + partnerships */}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--border)] p-3">
                  <h4 className="font-display text-base font-bold text-white">Fall of wickets</h4>
                  <div className="mt-2 space-y-1">
                    {fow.map((f) => (
                      <div key={f.wicket} className="flex items-center justify-between text-[10px]">
                        <span className="text-[var(--muted)]">
                          {f.wicket}-{f.runs} ({f.name})
                        </span>
                        <span className="text-white">{f.over}</span>
                      </div>
                    ))}
                    {fow.length === 0 && (
                      <p className="text-[10px] text-[var(--muted)]">No wickets fell.</p>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] p-3">
                  <h4 className="font-display text-base font-bold text-white">Partnerships</h4>
                  <div className="mt-2 space-y-1">
                    {partnerships.map((p, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="truncate text-[var(--muted)]">
                          {nameOf(p.playerIds[0])} &amp; {nameOf(p.playerIds[1])}
                        </span>
                        <span className="shrink-0 text-white">
                          {p.runs} ({p.balls}) {p.ended ? "" : "*"}
                        </span>
                      </div>
                    ))}
                    {partnerships.length === 0 && (
                      <p className="text-[10px] text-[var(--muted)]">No partnerships recorded.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Timeline */}
              <div className="mt-4 rounded-xl border border-[var(--border)] p-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-base font-bold text-white">Over timeline</h4>
                  <Chip>{inn.timeline.length} overs</Chip>
                </div>
                <div className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-1">
                  {inn.timeline.map((t, i) => (
                    <div key={i} className="flex items-start gap-2 text-[10px]">
                      <span
                        className={cn(
                          "mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full",
                          t.wicket ? "bg-red-400" : t.runs >= 10 ? "bg-[var(--gold)]" : "bg-[var(--muted)]",
                        )}
                      />
                      <span className="flex-1 text-[var(--muted)]">{t.text}</span>
                      <span className="font-semibold text-white">{t.runs}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Conditions */}
              <div className="mt-4 rounded-xl border border-[var(--border)] bg-black/20 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <MapPin size={12} className="text-[var(--muted)]" />
                  <span className="text-[11px] font-semibold text-white">{venue?.name}</span>
                  <Chip>{match.conditions.surface}</Chip>
                  <Chip><CloudSun size={10} /> {match.conditions.weather}</Chip>
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-[var(--muted)]">
                  {match.conditions.report}
                </p>
                <div className="mt-2 grid grid-cols-5 gap-2">
                  {[
                    { label: "Bounce", value: match.conditions.bounce },
                    { label: "Pace", value: match.conditions.pace },
                    { label: "Spin", value: match.conditions.spin },
                    { label: "Batting", value: match.conditions.batting },
                    { label: "Dew", value: match.conditions.dew },
                  ].map((s) => (
                    <div key={s.label}>
                      <p className="text-[8px] text-[var(--muted)]">{s.label}</p>
                      <div className="stat-track mt-0.5">
                        <div className="stat-fill" style={{ width: `${s.value}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex gap-2 rounded-lg bg-[var(--gold)]/5 p-2.5">
                <Info size={13} className="mt-0.5 shrink-0 text-[var(--gold)]" />
                <p className="text-[10px] leading-relaxed text-[var(--muted)]">
                  Every total, phase split, partnership and individual figure above comes from the
                  same ball-by-ball simulation. The scorecard is internally consistent by
                  construction.
                </p>
              </div>
            </>
          )}
        </>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-[var(--border)] bg-black/20 p-3">
            <div className="flex items-center gap-2">
              <CloudSun size={14} className="text-[var(--gold)]" />
              <p className="text-xs font-semibold text-white">{match.conditions.surface}</p>
              <Chip>{match.conditions.weather}</Chip>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">
              {match.conditions.report}
            </p>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {[
                { label: "Bounce", value: match.conditions.bounce },
                { label: "Pace", value: match.conditions.pace },
                { label: "Spin", value: match.conditions.spin },
                { label: "Batting", value: match.conditions.batting },
                { label: "Dew", value: match.conditions.dew },
              ].map((s) => (
                <div key={s.label}>
                  <p className="text-[8px] text-[var(--muted)]">{s.label}</p>
                  <div className="stat-track mt-0.5">
                    <div className="stat-fill" style={{ width: `${s.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[homeDef, awayDef].map((d) => {
              if (!d) return null;
              const lineup = match.lineups?.[d.id];
              const submitted = match.lineupSubmitted?.[d.id];
              return (
                <div key={d.id} className="rounded-xl border border-[var(--border)] p-3">
                  <div className="flex items-center gap-2">
                    <TeamBadge short={d.short} color={d.color} accent={d.accent} size="sm" />
                    <div>
                      <p className="text-[11px] font-semibold text-white">{d.name}</p>
                      <p className="text-[9px] text-[var(--muted)]">
                        {submitted ? "XI submitted" : "XI pending"}
                      </p>
                    </div>
                  </div>
                  {lineup ? (
                    <div className="mt-2 grid grid-cols-1 gap-1">
                      {lineup.xi.map((id) => {
                        const p = season.players.find((x) => x.id === id);
                        return (
                          <div key={id} className="flex items-center gap-1.5 text-[10px]">
                            <span className="text-[8px] text-[var(--muted)]">
                              {lineup.battingOrder.indexOf(id) + 1}
                            </span>
                            <span className="truncate text-white">{p?.name}</span>
                            {id === lineup.captain && <span className="text-[8px] text-[var(--gold)]">C</span>}
                            {id === lineup.viceCaptain && <span className="text-[8px] text-[var(--muted)]">VC</span>}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-2 flex items-center gap-1.5 text-[10px] text-[var(--muted)]">
                      <Users size={11} /> Lineup hidden until both teams submit.
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-[var(--lime)]/5 p-2.5">
            <CalendarDays size={13} className="text-[var(--lime)]" />
            <p className="text-[10px] text-[var(--muted)]">
              This fixture has not been simulated yet. Play the matchday from the Match Centre to
              generate the complete scorecard.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}

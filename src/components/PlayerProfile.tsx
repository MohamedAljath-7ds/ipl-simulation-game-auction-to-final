"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Globe2,
  Info,
  Shield,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { MatchState, RoomState, SeasonDef } from "@/lib/data/types";
import { baseRating, currentRating, venueFit } from "@/lib/engine/ratings";
import { venueAsConditions } from "@/lib/engine/conditions";
import { careerFor } from "@/lib/clientStats";
import { cn, formatCr, ROLE_COLOR, ROLE_LABEL, runRate } from "@/lib/shared";
import { Chip, Kpi, Modal, Panel, PlayerAvatar, StatBar, TeamBadge } from "./ui";

type Tab = "overview" | "skills" | "venue" | "career";

export default function PlayerProfile({
  season,
  state,
  playerId,
  onClose,
}: {
  season: SeasonDef;
  state: RoomState;
  playerId: string | null;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const player = playerId ? season.players.find((p) => p.id === playerId) : undefined;
  const open = Boolean(playerId && player);

  const derived = useMemo(() => {
    if (!player) return null;
    const dyn = state.dynamicPlayers[player.id];
    const rating = currentRating(player, dyn);
    const base = baseRating(player);
    const career = careerFor(state, player.id);
    const franchise = state.franchises.find((f) => f.squad.some((s) => s.playerId === player.id));
    const entry = franchise?.squad.find((s) => s.playerId === player.id);
    const def = season.franchises.find((f) => f.id === franchise?.id);
    const fits = season.venues
      .map((v) => ({ venue: v, fit: venueFit(player, v, venueAsConditions(v)) }))
      .sort((a, b) => b.fit - a.fit);
    const recent: {
      match: MatchState;
      runs: number;
      balls: number;
      wickets: number;
      conceded: number;
    }[] = [];
    for (const m of state.matches) {
      if (!m.result) continue;
      for (const inn of m.result.innings) {
        const bat = inn.batting.find((b) => b.playerId === player.id && !b.dnb);
        const bowl = inn.bowling.find((b) => b.playerId === player.id);
        if (bat || bowl) {
          recent.push({
            match: m,
            runs: bat?.runs ?? 0,
            balls: bat?.balls ?? 0,
            wickets: bowl?.wickets ?? 0,
            conceded: bowl?.runs ?? 0,
          });
        }
      }
    }
    return {
      dyn,
      rating,
      base,
      career,
      franchise,
      entry,
      def,
      fits,
      recent: recent.slice(-6).reverse(),
      battingAvg: career.dismissals > 0 ? career.runs / career.dismissals : career.runs,
      strikeRate: career.balls > 0 ? (career.runs / career.balls) * 100 : 0,
      bowlingAvg: career.wickets > 0 ? career.conceded / career.wickets : 0,
      economy: career.ballsBowled > 0 ? career.conceded / (career.ballsBowled / 6) : 0,
    };
  }, [player, state, season]);

  if (!open || !player || !derived) return null;

  const development =
    player.age <= 23 && player.potential >= 78
      ? "High development potential"
      : player.age <= 26 && player.potential >= 82
        ? "On the rise"
        : player.age >= 34
          ? "In the decline phase"
          : player.age >= 31
            ? "Past-prime years"
            : "Peak years";

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <TrendingUp size={14} /> },
    { id: "skills", label: "Attributes", icon: <BarChart3 size={14} /> },
    { id: "venue", label: "Venue fit", icon: <Globe2 size={14} /> },
    { id: "career", label: "Career", icon: <CalendarDays size={14} /> },
  ];

  return (
    <Modal open={open} onClose={onClose} title={player.name} wide>
      {/* Header */}
      <div className="flex flex-wrap items-start gap-3">
        <PlayerAvatar player={player} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="font-display text-2xl font-bold text-white">{player.name}</h3>
            <Chip>{ROLE_LABEL[player.role]}</Chip>
            <Chip>{player.country}</Chip>
            {derived.def && (
              <Chip tone="gold">
                {derived.def.short}
              </Chip>
            )}
          </div>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            {player.battingStyle} · {player.bowlingStyle} · Age {player.age} · Base {formatCr(player.basePrice)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip tone={derived.rating >= 80 ? "lime" : "default"}>Rating {derived.rating}</Chip>
            <Chip>Form {derived.dyn?.form ?? player.form}</Chip>
            <Chip>Fitness {derived.dyn?.fitness ?? player.fitness}</Chip>
            <Chip tone="gold">Potential {player.potential}</Chip>
            {derived.entry && (
              <Chip>
                {derived.entry.source} · {formatCr(derived.entry.price)}
              </Chip>
            )}
          </div>
        </div>
        <div className="text-right">
          <p className="font-display text-4xl font-extrabold leading-none text-white">{derived.rating}</p>
          <p className="text-[10px] text-[var(--muted)]">overall</p>
          <p className="mt-1 text-[10px] text-[var(--muted)]">base {derived.base}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-4 flex gap-1 overflow-x-auto rounded-lg border border-[var(--border)] p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-semibold",
              tab === t.id
                ? "bg-[var(--lime)]/15 text-[var(--lime)]"
                : "text-[var(--muted)] hover:text-white",
            )}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab === "overview" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Kpi label="Form" value={derived.dyn?.form ?? player.form} tone="lime" />
              <Kpi label="Fitness" value={derived.dyn?.fitness ?? player.fitness} />
              <Kpi label="Potential" value={player.potential} />
              <Kpi label="Matches" value={derived.career.matches} />
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-[var(--lime)]/5 p-2.5">
              <Sparkles size={14} className="text-[var(--lime)]" />
              <p className="text-[11px] text-slate-200">
                Development profile: <span className="font-semibold text-white">{development}</span>
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Panel className="p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                  Key batting
                </p>
                <StatBar label="Technique" value={player.attributes.technique} />
                <StatBar label="Power" value={player.attributes.power} tone="warm" />
                <StatBar label="Rotation" value={player.attributes.rotation} tone="cool" />
              </Panel>
              <Panel className="p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                  Key bowling
                </p>
                <StatBar label="Control" value={player.attributes.control} />
                <StatBar label="Variation" value={player.attributes.variation} tone="cool" />
                <StatBar label="Pace" value={player.attributes.pace} tone="warm" />
              </Panel>
            </div>
            <Panel className="p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                Best venue fits
              </p>
              <div className="mt-2 space-y-1.5">
                {derived.fits.slice(0, 3).map((f) => (
                  <div key={f.venue.id} className="flex items-center gap-2">
                    <span className="w-24 truncate text-[10px] text-white">{f.venue.city}</span>
                    <div className="stat-track flex-1">
                      <div
                        className={cn("stat-fill", f.fit < 0 && "stat-fill-warm")}
                        style={{ width: `${Math.max(0, Math.min(100, ((f.fit + 18) / 36) * 100))}%` }}
                      />
                    </div>
                    <span className={cn("w-10 text-right text-[10px] font-bold", f.fit >= 0 ? "text-[var(--lime)]" : "text-red-300")}>
                      {f.fit >= 0 ? "+" : ""}
                      {f.fit.toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        )}

        {tab === "skills" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Panel className="p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                Batting ability
              </p>
              <StatBar label="Technique" value={player.attributes.technique} />
              <StatBar label="Power" value={player.attributes.power} tone="warm" />
              <StatBar label="Rotation" value={player.attributes.rotation} tone="cool" />
              <StatBar label="Composure" value={player.attributes.composure} />
              <StatBar label="Temperament" value={player.attributes.temperament} />
            </Panel>
            <Panel className="p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                Bowling ability
              </p>
              <StatBar label="Pace" value={player.attributes.pace} tone="warm" />
              <StatBar label="Spin" value={player.attributes.spin} />
              <StatBar label="Swing" value={player.attributes.swing} tone="cool" />
              <StatBar label="Seam" value={player.attributes.seam} tone="cool" />
              <StatBar label="Bounce" value={player.attributes.bounce} />
              <StatBar label="Variation" value={player.attributes.variation} />
              <StatBar label="Control" value={player.attributes.control} />
              <StatBar label="Yorker" value={player.attributes.yorker} tone="warm" />
            </Panel>
            <Panel className="p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                Phase skills
              </p>
              <StatBar label="Powerplay (overs 1-6)" value={player.attributes.pp} tone="cool" />
              <StatBar label="Middle overs (7-15)" value={player.attributes.middle} />
              <StatBar label="Death overs (16-20)" value={player.attributes.death} tone="warm" />
            </Panel>
            <Panel className="p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                Match craft
              </p>
              <StatBar label="Fielding" value={player.attributes.fielding} tone="cool" />
              <StatBar label="Wicketkeeping" value={player.attributes.keeping} />
              <StatBar label="Fitness" value={player.attributes.fitness} />
              <StatBar label="Consistency" value={player.attributes.consistency} />
              <StatBar label="Temperament" value={player.attributes.temperament} />
            </Panel>
          </div>
        )}

        {tab === "venue" && (
          <div className="space-y-3">
            <div className="flex gap-2 rounded-lg bg-[var(--lime)]/5 p-3">
              <Globe2 size={15} className="mt-0.5 shrink-0 text-[var(--lime)]" />
              <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                Venue fit evaluates the actual skills of the player against the current surface, bounce,
                spin assistance, dew and boundary profile. It is an influence on performance
                probabilities — never a guaranteed outcome. Players with little ground history are
                still assessed on their real skills.
              </p>
            </div>
            <div className="space-y-2">
              {derived.fits.map((f) => (
                <div key={f.venue.id} className="rounded-xl border border-[var(--border)] p-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold text-white">{f.venue.name}</p>
                      <p className="text-[10px] text-[var(--muted)]">
                        {f.venue.city} · {f.venue.surface}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "font-display text-lg font-bold",
                        f.fit >= 0 ? "text-[var(--lime)]" : "text-red-300",
                      )}
                    >
                      {f.fit >= 0 ? "+" : ""}
                      {f.fit.toFixed(1)}
                    </span>
                  </div>
                  <div className="stat-track mt-2">
                    <div
                      className={cn("stat-fill", f.fit < 0 && "stat-fill-warm")}
                      style={{ width: `${Math.max(0, Math.min(100, ((f.fit + 18) / 36) * 100))}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[9px] text-slate-500">{f.venue.notes}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "career" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Kpi label="Runs" value={derived.career.runs} />
              <Kpi label="Strike rate" value={derived.strikeRate.toFixed(1)} />
              <Kpi label="Batting avg" value={derived.battingAvg.toFixed(1)} />
              <Kpi label="Wickets" value={derived.career.wickets} />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Kpi label="Bowling avg" value={derived.bowlingAvg.toFixed(1)} />
              <Kpi label="Economy" value={derived.economy.toFixed(2)} />
              <Kpi label="Fours" value={derived.career.fours} />
              <Kpi label="Sixes" value={derived.career.sixes} />
            </div>
            <div className="rounded-xl border border-[var(--border)] p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
                Recent appearances
              </p>
              <div className="mt-2 space-y-1.5">
                {derived.recent.map((r, i) => {
                  const m = r.match;
                  const oppId = m.homeId === m.result?.innings[0]?.battingTeamId ? m.awayId : m.homeId;
                  const opp = season.franchises.find((f) => f.id === oppId);
                  return (
                    <div key={`${m.id}-${i}`} className="flex items-center gap-2 rounded-lg bg-white/[0.03] p-2">
                      <CalendarDays size={11} className="text-[var(--muted)]" />
                      <span className="flex-1 truncate text-[10px] text-white">
                        vs {opp?.short ?? "—"} · {m.result?.result.margin}
                      </span>
                      {r.runs > 0 && (
                        <span className="text-[10px] font-semibold text-white">
                          {r.runs} ({r.balls})
                        </span>
                      )}
                      {r.wickets > 0 && (
                        <span className="text-[10px] font-semibold text-[var(--gold)]">
                          {r.wickets}/{r.conceded}
                        </span>
                      )}
                      {r.runs === 0 && r.wickets === 0 && (
                        <span className="text-[9px] text-[var(--muted)]">Appearance</span>
                      )}
                    </div>
                  );
                })}
                {derived.recent.length === 0 && (
                  <p className="py-3 text-[11px] text-[var(--muted)]">
                    No appearances recorded yet.
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2 rounded-lg bg-[var(--gold)]/5 p-2.5">
              <Info size={14} className="mt-0.5 shrink-0 text-[var(--gold)]" />
              <p className="text-[10px] leading-relaxed text-[var(--muted)]">
                Ratings, form and career statistics are simulated game values. They are not
                official BCCI records.
              </p>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

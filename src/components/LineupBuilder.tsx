"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Info,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import type { FranchiseState, Lineup, MatchState, PlayerDef, RoomState, SeasonDef } from "@/lib/data/types";
import { autoLineup } from "@/lib/engine/lineup";
import { currentRating, venueFit } from "@/lib/engine/ratings";
import { cn, formatCr, ROLE_COLOR, ROLE_LABEL } from "@/lib/shared";
import { Button, Chip, PlayerAvatar, TeamBadge } from "./ui";

interface LocalLineup {
  xi: string[];
  captain: string;
  viceCaptain: string;
  impactPlayer: string;
  battingOrder: string[];
}

export default function LineupBuilder({
  season,
  state,
  match,
  franchise,
  onSubmit,
  busy,
}: {
  season: SeasonDef;
  state: RoomState;
  match: MatchState;
  franchise: FranchiseState;
  onSubmit: (lineup: Lineup) => Promise<{ ok: boolean; error?: string }>;
  busy: boolean;
}) {
  const playersById = useMemo(
    () => new Map(season.players.map((p) => [p.id, p])),
    [season.players],
  );
  const venue = season.venues.find((v) => v.id === match.venueId) ?? season.venues[0];
  const squadIds = franchise.squad.map((s) => s.playerId);
  const squadKey = squadIds.join(",");
  const submitted = match.lineups?.[franchise.id];
  const submittedKey = submitted ? `${submitted.submittedAt}` : "none";

  const initialLocal = (): LocalLineup => {
    if (submitted) {
      return {
        xi: [...submitted.xi],
        captain: submitted.captain,
        viceCaptain: submitted.viceCaptain,
        impactPlayer: submitted.impactPlayer,
        battingOrder: [...submitted.battingOrder],
      };
    }
    if (!franchise.squad.length) {
      return { xi: [], captain: "", viceCaptain: "", impactPlayer: "", battingOrder: [] };
    }
    const initial = autoLineup({
      squadIds,
      playersById,
      dynamic: state.dynamicPlayers,
      venue,
      conditions: match.conditions,
      opponentIds: [],
      seed: `${match.id}:${franchise.id}`,
    });
    return {
      xi: [...initial.xi],
      captain: initial.captain,
      viceCaptain: initial.viceCaptain,
      impactPlayer: initial.impactPlayer,
      battingOrder: [...initial.battingOrder],
    };
  };
  const [local, setLocal] = useState<LocalLineup>(initialLocal);
  const [notice, setNotice] = useState<string | null>(null);

  const suggestion = useMemo(() => {
    if (!franchise.squad.length) return null;
    return autoLineup({
      squadIds,
      playersById,
      dynamic: state.dynamicPlayers,
      venue,
      conditions: match.conditions,
      opponentIds: [],
      seed: `${match.id}:${franchise.id}`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.id, squadKey, venue.id, season.players, state.dynamicPlayers]);



  const playerName = (id: string) => playersById.get(id)?.name ?? id;

  function togglePlayer(id: string) {
    setNotice(null);
    setLocal((prev) => {
      if (prev.xi.includes(id)) {
        const xi = prev.xi.filter((x) => x !== id);
        const battingOrder = prev.battingOrder.filter((x) => x !== id);
        let captain = prev.captain;
        let viceCaptain = prev.viceCaptain;
        if (captain === id) captain = xi[0] ?? "";
        if (viceCaptain === id) viceCaptain = xi[1] ?? xi[0] ?? "";
        return { ...prev, xi, battingOrder, captain, viceCaptain };
      }
      if (prev.xi.length >= 11) {
        setNotice("Your XI is full. Deselect a player before adding another.");
        return prev;
      }
      const xi = [...prev.xi, id];
      const battingOrder = [...prev.battingOrder, id];
      let captain = prev.captain;
      let viceCaptain = prev.viceCaptain;
      if (!captain) captain = id;
      else if (!viceCaptain) viceCaptain = id;
      return { ...prev, xi, battingOrder, captain, viceCaptain };
    });
  }

  function move(index: number, dir: -1 | 1) {
    setLocal((prev) => {
      const next = [...prev.battingOrder];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, battingOrder: next };
    });
  }

  function resetSuggestion() {
    if (!suggestion) return;
    setLocal({
      xi: [...suggestion.xi],
      captain: suggestion.captain,
      viceCaptain: suggestion.viceCaptain,
      impactPlayer: suggestion.impactPlayer,
      battingOrder: [...suggestion.battingOrder],
    });
    setNotice("AI venue-aware suggestion loaded. Adjust as needed.");
  }

  const validXI = local.xi.length === 11 && new Set(local.xi).size === 11;
  const captainOK = local.xi.includes(local.captain);
  const viceOK = local.xi.includes(local.viceCaptain);
  const impactOK = squadIds.includes(local.impactPlayer);
  const orderOK =
    [...local.battingOrder].sort().join(",") === [...local.xi].sort().join(",");
  const canSubmit = validXI && captainOK && viceOK && impactOK && orderOK && !busy;

  const xiPlayers = local.xi
    .map((id) => playersById.get(id))
    .filter((p): p is PlayerDef => Boolean(p));
  const keepers = xiPlayers.filter((p) => p.role === "WK" || p.attributes.keeping >= 70).length;
  const bowlers = xiPlayers.filter(
    (p) => p.role === "BWL" || p.role === "ALL" || p.attributes.control >= 55,
  ).length;

  async function submit() {
    if (!canSubmit) return;
    const res = await onSubmit({
      xi: local.xi,
      captain: local.captain,
      viceCaptain: local.viceCaptain,
      impactPlayer: local.impactPlayer,
      battingOrder: local.battingOrder,
      submittedAt: Date.now(),
    });
    if (!res.ok) setNotice(res.error ?? "Could not submit the lineup.");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TeamBadge
            short={season.franchises.find((f) => f.id === franchise.id)?.short ?? "—"}
            color={season.franchises.find((f) => f.id === franchise.id)?.color ?? "#334155"}
            accent={season.franchises.find((f) => f.id === franchise.id)?.accent ?? "#94a3b8"}
            size="sm"
          />
          <p className="text-xs font-semibold text-white">Select your Playing XI</p>
          {submitted && <Chip tone="lime"><Check size={11} /> Submitted</Chip>}
        </div>
        <div className="flex items-center gap-2">
          <Chip tone={validXI ? "lime" : "gold"}>{local.xi.length}/11</Chip>
          <Button size="sm" variant="ghost" onClick={resetSuggestion} disabled={!suggestion}>
            <RotateCcw size={13} /> AI suggestion
          </Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-4">
        {[
          { label: "Keepers", value: keepers, ok: keepers >= 1 },
          { label: "Bowling options", value: bowlers, ok: bowlers >= 4 },
          { label: "Captain set", value: captainOK ? 1 : 0, ok: captainOK },
          { label: "Vice set", value: viceOK ? 1 : 0, ok: viceOK },
        ].map((s) => (
          <div
            key={s.label}
            className={cn(
              "rounded-lg border px-2 py-1.5",
              s.ok ? "border-[var(--lime)]/25 bg-[var(--lime)]/5" : "border-amber-500/25 bg-amber-500/5",
            )}
          >
            <p className="text-[9px] text-[var(--muted)]">{s.label}</p>
            <p className={cn("font-display text-sm font-bold", s.ok ? "text-[var(--lime)]" : "text-amber-300")}>
              {s.ok ? "OK" : s.label === "Captain set" || s.label === "Vice set" ? "—" : String(s.value)}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_0.5fr]">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Your squad
            </p>
            <p className="text-[10px] text-[var(--muted)]">
              {squadIds.length} players · click to toggle
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {franchise.squad.map((entry) => {
              const p = playersById.get(entry.playerId);
              if (!p) return null;
              const selected = local.xi.includes(p.id);
              const fit = venueFit(p, venue, match.conditions);
              const dyn = state.dynamicPlayers[p.id];
              return (
                <button
                  key={p.id}
                  onClick={() => togglePlayer(p.id)}
                  className={cn(
                    "rounded-xl border p-2 text-left transition",
                    selected
                      ? "border-[var(--lime)]/60 bg-[var(--lime)]/10"
                      : "border-[var(--border)] bg-white/[0.02] hover:border-[var(--border-strong)]",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <PlayerAvatar player={p} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-white">{p.name}</p>
                      <p className="text-[9px] text-[var(--muted)]">
                        {ROLE_LABEL[p.role]} · {formatCr(entry.price)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-md border text-[10px]",
                        selected
                          ? "border-[var(--lime)] bg-[var(--lime)] text-[#0a1206]"
                          : "border-[var(--border-strong)] text-transparent",
                      )}
                    >
                      <Check size={12} />
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[9px] text-[var(--muted)]">
                    <span className="font-semibold text-white">
                      {currentRating(p, dyn)}
                    </span>
                    <span>form {dyn?.form ?? p.form}</span>
                    <span>fit {fit >= 0 ? "+" : ""}{fit.toFixed(1)}</span>
                    <span
                      className="ml-auto h-1.5 w-1.5 rounded-full"
                      style={{ background: ROLE_COLOR[p.role] }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-[var(--border)] bg-black/20 p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Batting order
            </p>
            <div className="mt-2 space-y-1">
              {local.battingOrder.map((id, i) => (
                <div key={id} className="flex items-center gap-1.5 rounded-lg bg-white/[0.03] px-1.5 py-1">
                  <span className="w-4 text-[10px] font-bold text-[var(--muted)]">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-white">
                    {playerName(id)}
                  </span>
                  <button
                    onClick={() => move(i, -1)}
                    className="rounded p-0.5 text-[var(--muted)] hover:bg-white/10 hover:text-white"
                    aria-label="Move up"
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    onClick={() => move(i, 1)}
                    className="rounded p-0.5 text-[var(--muted)] hover:bg-white/10 hover:text-white"
                    aria-label="Move down"
                  >
                    <ArrowDown size={11} />
                  </button>
                </div>
              ))}
              {local.battingOrder.length === 0 && (
                <p className="text-[10px] text-[var(--muted)]">Select players to build the order.</p>
              )}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-black/20 p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Roles
            </p>
            <label className="block">
              <span className="text-[9px] text-[var(--muted)]">Captain</span>
              <select
                className="input select mt-1 py-1.5 text-[11px]"
                value={local.captain}
                onChange={(e) => setLocal((p) => ({ ...p, captain: e.target.value }))}
              >
                {local.xi.map((id) => (
                  <option key={id} value={id}>{playerName(id)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[9px] text-[var(--muted)]">Vice-captain</span>
              <select
                className="input select mt-1 py-1.5 text-[11px]"
                value={local.viceCaptain}
                onChange={(e) => setLocal((p) => ({ ...p, viceCaptain: e.target.value }))}
              >
                {local.xi.map((id) => (
                  <option key={id} value={id}>{playerName(id)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[9px] text-[var(--muted)]">Impact player</span>
              <select
                className="input select mt-1 py-1.5 text-[11px]"
                value={local.impactPlayer}
                onChange={(e) => setLocal((p) => ({ ...p, impactPlayer: e.target.value }))}
              >
                {squadIds.map((id) => (
                  <option key={id} value={id}>
                    {playerName(id)}
                    {local.xi.includes(id) ? " (XI)" : " (bench)"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <Button className="w-full" onClick={submit} disabled={!canSubmit}>
            <ShieldCheck size={15} /> {submitted ? "Update lineup" : "Submit lineup"}
          </Button>
          {!canSubmit && (
            <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-amber-300">
              <Info size={12} className="mt-0.5 shrink-0" />
              {!validXI
                ? "Select exactly 11 unique players."
                : !captainOK || !viceOK
                  ? "Captain and vice-captain must be in the XI."
                  : !impactOK
                    ? "Impact player must be in your squad."
                    : !orderOK
                      ? "Batting order must match the XI exactly."
                      : "Complete your selection."}
            </p>
          )}
          {notice && (
            <p className="rounded-lg bg-amber-500/10 px-2.5 py-2 text-[10px] text-amber-200">
              {notice}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

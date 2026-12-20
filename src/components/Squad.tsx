"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronRight,
  Search,
  Shield,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import type { PlayerDef } from "@/lib/data/types";
import { currentRating, venueFit } from "@/lib/engine/ratings";
import { venueAsConditions } from "@/lib/engine/conditions";
import { careerFor } from "@/lib/clientStats";
import { cn, formatCr, ROLE_COLOR, ROLE_LABEL } from "@/lib/shared";
import type { ScreenProps } from "./screenTypes";
import {
  Button,
  Chip,
  Panel,
  PlayerAvatar,
  SectionHead,
  StatBar,
  TeamBadge,
} from "./ui";

export default function Squad({
  season,
  state,
  me,
  onViewPlayer,
}: ScreenProps) {
  const [franchiseId, setFranchiseId] = useState(me?.franchiseId ?? season.franchises[0].id);
  const [roleFilter, setRoleFilter] = useState<"ALL" | "BAT" | "BWL" | "WK" | "ALLROUND">("ALL");
  const [sort, setSort] = useState<"rating" | "form" | "fitness" | "price">("rating");
  const [search, setSearch] = useState("");

  const franchise = state.franchises.find((f) => f.id === franchiseId);
  const def = season.franchises.find((f) => f.id === franchiseId);
  const venue = season.venues.find((v) => v.id === def?.venueId);
  const conditions = venue ? venueAsConditions(venue) : undefined;

  const rows = useMemo(() => {
    if (!franchise) return [];
    return franchise.squad
      .map((entry) => {
        const player = season.players.find((p) => p.id === entry.playerId);
        if (!player) return null;
        const dyn = state.dynamicPlayers[player.id];
        const career = careerFor(state, player.id);
        const fit = venue && conditions ? venueFit(player, venue, conditions) : 0;
        return {
          entry,
          player,
          dyn,
          career,
          fit,
          rating: currentRating(player, dyn),
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [franchise, season.players, state, venue, conditions]);

  const filtered = useMemo(() => {
    let list = [...rows];
    if (roleFilter !== "ALL") {
      if (roleFilter === "ALLROUND") list = list.filter((r) => r.player.role === "ALL");
      else list = list.filter((r) => r.player.role === roleFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((r) => r.player.name.toLowerCase().includes(q));
    }
    list.sort((a, b) => {
      if (sort === "form") return (b.dyn?.form ?? b.player.form) - (a.dyn?.form ?? a.player.form);
      if (sort === "fitness") return (b.dyn?.fitness ?? b.player.fitness) - (a.dyn?.fitness ?? a.player.fitness);
      if (sort === "price") return b.entry.price - a.entry.price;
      return b.rating - a.rating;
    });
    return list;
  }, [rows, roleFilter, search, sort]);

  const counts = useMemo(() => {
    const c = { BAT: 0, BWL: 0, ALL: 0, WK: 0, overseas: 0 };
    for (const r of rows) {
      c[r.player.role] += 1;
      if (r.player.country !== "IND") c.overseas += 1;
    }
    return c;
  }, [rows]);

  const purse = franchise ? Math.max(0, season.purse - franchise.spent) : 0;
  const slots = franchise ? Math.max(0, season.squadLimit - franchise.squad.length) : 0;

  return (
    <div className="space-y-5">
      <SectionHead
        eyebrow="Squads & player profiles"
        title="The playing squad"
        subtitle="Switch between all ten franchises. Every player has full attributes, form, fitness and home-venue compatibility."
        action={<Chip tone="gold"><Sparkles size={11} /> {rows.length} players</Chip>}
      />

      {/* Franchise switcher */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {state.franchises.map((f) => {
          const d = season.franchises.find((x) => x.id === f.id);
          const active = f.id === franchiseId;
          const mine = f.id === me?.franchiseId;
          return (
            <button
              key={f.id}
              onClick={() => setFranchiseId(f.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-2 transition",
                active
                  ? "border-[var(--lime)]/50 bg-[var(--lime)]/10"
                  : "border-[var(--border)] bg-white/[0.02] hover:border-[var(--border-strong)]",
              )}
            >
              <TeamBadge short={d?.short ?? "—"} color={d?.color ?? "#334155"} accent={d?.accent ?? "#94a3b8"} size="sm" />
              <div className="text-left">
                <p className="text-[11px] font-semibold text-white">{d?.short}</p>
                <p className="text-[9px] text-[var(--muted)]">{f.squad.length} players</p>
              </div>
              {mine && <span className="text-[8px] font-bold text-[var(--lime)]">YOU</span>}
            </button>
          );
        })}
      </div>

      {/* Franchise summary */}
      <Panel className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <TeamBadge short={def?.short ?? "—"} color={def?.color ?? "#334155"} accent={def?.accent ?? "#94a3b8"} size="lg" />
            <div>
              <p className="font-display text-xl font-bold text-white">{def?.name}</p>
              <p className="text-[11px] text-[var(--muted)]">
                {franchise?.isAI ? `AI · ${franchise.strategy}` : franchise?.ownerName ?? "Owner"} · Home at {venue?.name}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip>Purse {formatCr(purse)}</Chip>
            <Chip>{slots} slots</Chip>
            <Chip>{franchise?.retained.length ?? 0} retained</Chip>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6">
          {[
            { label: "Batters", value: counts.BAT, color: ROLE_COLOR.BAT },
            { label: "Bowlers", value: counts.BWL, color: ROLE_COLOR.BWL },
            { label: "All-rounders", value: counts.ALL, color: ROLE_COLOR.ALL },
            { label: "Keepers", value: counts.WK, color: ROLE_COLOR.WK },
            { label: "Overseas", value: counts.overseas, color: "#94a3b8" },
            { label: "Squad", value: rows.length, color: "#c8f542" },
          ].map((c) => (
            <div key={c.label} className="rounded-lg border border-[var(--border)] bg-black/20 p-2 text-center">
              <p className="font-display text-xl font-bold" style={{ color: c.color }}>
                {c.value}
              </p>
              <p className="text-[9px] text-[var(--muted)]">{c.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          {counts.WK === 0 && (
            <Chip tone="danger">
              <AlertTriangle size={11} /> No keeper
            </Chip>
          )}
          {counts.BWL + counts.ALL < 4 && (
            <Chip tone="danger">
              <AlertTriangle size={11} /> Bowling depth low
            </Chip>
          )}
          {counts.overseas >= season.overseasLimit && (
            <Chip tone="gold">Overseas quota full</Chip>
          )}
          {counts.BWL + counts.ALL >= 5 && (
            <Chip tone="lime">
              <Shield size={11} /> Balanced attack
            </Chip>
          )}
        </div>
      </Panel>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            className="input pl-8"
            placeholder="Search player"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1 rounded-lg border border-[var(--border)] p-1">
          {(["ALL", "BAT", "BWL", "ALLROUND", "WK"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={cn(
                "rounded-md px-2 py-1 text-[10px] font-semibold",
                roleFilter === r ? "bg-[var(--lime)]/15 text-[var(--lime)]" : "text-[var(--muted)]",
              )}
            >
              {r === "ALLROUND" ? "ALL-R" : r}
            </button>
          ))}
        </div>
        <select
          className="input select w-auto py-2 text-[11px]"
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
        >
          <option value="rating">Sort: Rating</option>
          <option value="form">Sort: Form</option>
          <option value="fitness">Sort: Fitness</option>
          <option value="price">Sort: Price</option>
        </select>
      </div>

      {/* Player cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((r) => (
          <button
            key={r.player.id}
            onClick={() => onViewPlayer(r.player.id)}
            className="panel panel-hover p-3 text-left"
          >
            <div className="flex items-start gap-2.5">
              <PlayerAvatar player={r.player} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-white">{r.player.name}</p>
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: ROLE_COLOR[r.player.role] }}
                  />
                </div>
                <p className="text-[10px] text-[var(--muted)]">
                  {ROLE_LABEL[r.player.role]} · {r.player.country} · {formatCr(r.entry.price)} paid
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-xl font-extrabold leading-none text-white">
                  {r.rating}
                </p>
                <p className="text-[9px] text-[var(--muted)]">rating</p>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <div>
                <p className="text-[9px] text-[var(--muted)]">Form</p>
                <div className="stat-track mt-1">
                  <div className="stat-fill" style={{ width: `${r.dyn?.form ?? r.player.form}%` }} />
                </div>
              </div>
              <div>
                <p className="text-[9px] text-[var(--muted)]">Fitness</p>
                <div className="stat-track mt-1">
                  <div className="stat-fill stat-fill-cool" style={{ width: `${r.dyn?.fitness ?? r.player.fitness}%` }} />
                </div>
              </div>
              <div>
                <p className="text-[9px] text-[var(--muted)]">Home fit</p>
                <p className={cn("mt-1 text-[10px] font-bold", r.fit >= 0 ? "text-[var(--lime)]" : "text-red-300")}>
                  {r.fit >= 0 ? "+" : ""}
                  {r.fit.toFixed(1)}
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border)] pt-2">
              <div className="flex gap-3 text-[10px] text-[var(--muted)]">
                <span>
                  <span className="font-semibold text-white">{r.career.runs}</span> runs
                </span>
                <span>
                  <span className="font-semibold text-white">{r.career.wickets}</span> wkts
                </span>
                <span>
                  <span className="font-semibold text-white">{r.career.matches}</span> matches
                </span>
              </div>
              <ChevronRight size={13} className="text-[var(--muted)]" />
            </div>

            <div className="mt-2 flex flex-wrap gap-1">
              <Chip tone={r.entry.source === "retained" ? "gold" : "default"}>
                {r.entry.source}
              </Chip>
              <Chip>{r.player.battingStyle.replace("-hand bat", "")}</Chip>
              {r.player.role !== "BAT" && r.player.role !== "WK" && (
                <Chip>{r.player.bowlingStyle.replace("Right-arm ", "R-ARM ").replace("Left-arm ", "L-ARM ")}</Chip>
              )}
            </div>
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <Panel className="p-8 text-center">
          <Users size={28} className="mx-auto text-[var(--muted)]" />
          <p className="mt-2 font-display text-xl font-bold text-white">No players match</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Adjust the role filter or search term. The squad will fill during the auction.
          </p>
          <Button className="mt-3" variant="secondary" onClick={() => { setSearch(""); setRoleFilter("ALL"); }}>
            Reset filters
          </Button>
        </Panel>
      )}

      <Panel className="p-4">
        <div className="flex gap-2.5">
          <TrendingUp size={15} className="mt-0.5 shrink-0 text-[var(--lime)]" />
          <p className="text-[11px] leading-relaxed text-[var(--muted)]">
            Home fit uses the real pitch and boundary profile of the venue plus the actual
            skills of each player. It is an influence, never a guarantee — away venues are evaluated separately
            before every match.
          </p>
        </div>
      </Panel>
    </div>
  );
}

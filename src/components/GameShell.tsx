"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  CircleDot,
  ClipboardList,
  Copy,
  Gavel,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Shield,
  Table2,
  Trophy,
  Users,
} from "lucide-react";
import type { RoomResponse, RoomState, SeasonDef } from "@/lib/data/types";
import type { SavedSession, TabId } from "@/lib/shared";
import { cn, formatCr } from "@/lib/shared";
import { pointsTable } from "@/lib/clientStats";
import { Button, Chip, LiveDot, TeamBadge } from "./ui";
import Lobby from "./Lobby";
import Auction from "./Auction";
import Dashboard from "./Dashboard";
import Squad from "./Squad";
import MatchCentre from "./MatchCentre";
import { Fixtures, Playoffs, PointsTable, SeasonStats } from "./Tables";
import PlayerProfile from "./PlayerProfile";
import MatchScorecard from "./MatchScorecard";
import type { ScreenProps } from "./screenTypes";

interface Props {
  season: SeasonDef;
  room: RoomResponse;
  sessions: SavedSession[];
  activeSession: SavedSession;
  tab: TabId;
  onTab: (tab: TabId) => void;
  onAction: (
    action: string,
    payload?: Record<string, unknown>,
  ) => Promise<{ ok: boolean; error?: string }>;
  onRefresh: () => void;
  onSwitchSession: (s: SavedSession) => void;
  onLeave: () => void;
  selectedMatch: string | null;
  setSelectedMatch: (id: string | null) => void;
  playerModal: string | null;
  setPlayerModal: (id: string | null) => void;
  toast: string | null;
  setToast: (t: string | null) => void;
  error: string | null;
  roomLoading: boolean;
  busy: boolean;
}

export default function GameShell({
  season,
  room,
  sessions,
  activeSession,
  tab,
  onTab,
  onAction,
  onRefresh,
  onSwitchSession,
  onLeave,
  selectedMatch,
  setSelectedMatch,
  playerModal,
  setPlayerModal,
  toast,
  setToast,
  error,
  roomLoading,
  busy,
}: Props) {
  const state = room.state;
  const me = room.me;
  const def = season.franchises.find((f) => f.id === me?.franchiseId);
  const status = state.status;

  const myMatches = useMemo(
    () =>
      state.matches.filter(
        (m) =>
          me &&
          !m.result &&
          (m.homeId === me.franchiseId || m.awayId === me.franchiseId),
      ),
    [state.matches, me],
  );
  const pendingLineup = myMatches.find(
    (m) => !m.lineups?.[me!.franchiseId] && m.status !== "simulated",
  );

  const table = useMemo(() => pointsTable(state, season), [state, season]);
  const position = me ? table.findIndex((r) => r.franchiseId === me.franchiseId) + 1 : 0;

  const tabs = useMemo(() => {
    const list: { id: TabId; label: string; icon: React.ReactNode; badge?: React.ReactNode }[] = [];
    if (status === "lobby") {
      list.push({ id: "lobby", label: "Lobby", icon: <Users size={17} /> });
    }
    list.push({ id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={17} /> });
    list.push({ id: "squad", label: "Squads", icon: <Shield size={17} /> });
    if (status === "auction" || state.auction) {
      list.push({
        id: "auction",
        label: "Auction",
        icon: <Gavel size={17} />,
        badge: status === "auction" ? <LiveDot /> : undefined,
      });
    }
    list.push({
      id: "match",
      label: "Match Centre",
      icon: <ClipboardList size={17} />,
      badge: pendingLineup ? <span className="h-2 w-2 rounded-full bg-[var(--gold)]" /> : undefined,
    });
    list.push({ id: "table", label: "Table", icon: <Table2 size={17} /> });
    list.push({ id: "fixtures", label: "Fixtures", icon: <CalendarDays size={17} /> });
    if (
      status === "playoffs" ||
      status === "final" ||
      status === "complete" ||
      state.matches.some((m) => m.stage !== "league")
    ) {
      list.push({ id: "playoffs", label: "Playoffs", icon: <Trophy size={17} /> });
    }
    list.push({ id: "stats", label: "Stats", icon: <BarChart3 size={17} /> });
    return list;
  }, [status, state.auction, state.matches, pendingLineup]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [tab]);

  const screenProps: ScreenProps = {
    season,
    state,
    me,
    onAction,
    busy,
    onGoTab: onTab,
    onViewMatch: setSelectedMatch,
    onViewPlayer: setPlayerModal,
  };

  function renderTab() {
    if (!me) {
      return (
        <div className="panel p-8 text-center">
          <p className="font-display text-2xl font-bold text-white">Session not recognised</p>
          <p className="mt-2 text-sm text-[var(--muted)]">
            This browser does not hold a valid owner token for this room. Switch to a saved
            session or leave and rejoin.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="secondary" onClick={onLeave}>
              Back to main menu
            </Button>
          </div>
        </div>
      );
    }
    switch (tab) {
      case "lobby":
        return (
          <Lobby
            key={`lobby-${me?.franchiseId}-${JSON.stringify(state.retention.submitted)}`}
            {...screenProps}
          />
        );
      case "auction":
        return <Auction {...screenProps} />;
      case "squad":
        return <Squad {...screenProps} />;
      case "match":
        return <MatchCentre {...screenProps} />;
      case "table":
        return <PointsTable {...screenProps} />;
      case "fixtures":
        return <Fixtures {...screenProps} />;
      case "playoffs":
        return <Playoffs {...screenProps} />;
      case "stats":
        return <SeasonStats {...screenProps} />;
      case "dashboard":
      default:
        return <Dashboard {...screenProps} />;
    }
  }

  const inviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/?room=${state.code}`
      : `/?room=${state.code}`;

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 flex-col border-r border-[var(--border)] bg-[#070e17]/90 backdrop-blur-xl lg:flex">
        <div className="flex items-center gap-3 px-5 pb-4 pt-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--lime)] text-[#0a1206]">
            <CircleDot size={22} strokeWidth={2.5} />
          </div>
          <div>
            <p className="font-display text-lg font-extrabold uppercase leading-none text-white">
              Auction League
            </p>
            <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--lime)]">
              IPL Simulator
            </p>
          </div>
        </div>

        {me && def && (
          <div className="mx-4 mb-4 rounded-2xl border border-[var(--border)] bg-white/[0.025] p-3">
            <div className="flex items-center gap-2.5">
              <TeamBadge short={def.short} color={def.color} accent={def.accent} size="md" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{def.name}</p>
                <p className="truncate text-[10px] text-[var(--muted)]">
                  {me.ownerName} · {me.isHost ? "Host" : "Owner"}
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[10px]">
              <span className="text-[var(--muted)]">
                {status === "lobby" ? "Lobby" : status === "auction" ? "Auction live" : status === "complete" ? "Season complete" : `Round ${Math.min(state.round, 9)}/9`}
              </span>
              {position > 0 && (
                <Chip tone={position <= 4 ? "lime" : "default"}>#{position}</Chip>
              )}
            </div>
          </div>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => onTab(t.id)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition",
                tab === t.id
                  ? "bg-[var(--lime)]/12 text-[var(--lime)]"
                  : "text-[var(--muted)] hover:bg-white/[0.04] hover:text-white",
              )}
            >
              {t.icon}
              <span className="flex-1">{t.label}</span>
              {t.badge}
            </button>
          ))}
        </nav>

        <div className="space-y-2 border-t border-[var(--border)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
              Room
            </span>
            <button
              onClick={() => {
                if (typeof window !== "undefined") {
                  navigator.clipboard?.writeText(inviteLink);
                  setToast("Invite link copied.");
                }
              }}
              className="flex items-center gap-1 text-[10px] font-bold text-[var(--lime)] hover:underline"
            >
              <Copy size={11} /> {state.code}
            </button>
          </div>
          {sessions.length > 1 && (
            <div className="relative">
              <select
                className="input select py-1.5 text-[11px]"
                value={activeSession.token}
                onChange={(e) => {
                  const s = sessions.find((x) => x.token === e.target.value);
                  if (s) onSwitchSession(s);
                }}
              >
                {sessions.map((s) => (
                  <option key={s.token} value={s.token}>
                    {s.ownerName} · {season.franchises.find((f) => f.id === s.franchiseId)?.short}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              onClick={onRefresh}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] py-1.5 text-[10px] font-semibold text-[var(--muted)] hover:text-white"
            >
              <RefreshCw size={12} className={roomLoading ? "animate-spin" : ""} /> Sync
            </button>
            <button
              onClick={onLeave}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] py-1.5 text-[10px] font-semibold text-[var(--muted)] hover:text-red-300"
            >
              <LogOut size={12} /> Leave
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
      {/* Mobile header + nav */}
      <div className="sticky top-0 z-30 border-b border-[var(--border)] bg-[#070e17]/95 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--lime)] text-[#0a1206]">
              <CircleDot size={18} strokeWidth={2.5} />
            </div>
            <div>
              <p className="font-display text-sm font-extrabold uppercase leading-none text-white">
                Auction League
              </p>
              <p className="text-[8px] uppercase tracking-[0.18em] text-[var(--lime)]">
                Room {state.code}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {me && def && (
              <TeamBadge short={def.short} color={def.color} accent={def.accent} size="sm" />
            )}
            <button
              onClick={onRefresh}
              className="rounded-lg border border-[var(--border)] p-2 text-[var(--muted)]"
              aria-label="Sync"
            >
              <RefreshCw size={14} className={roomLoading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => onTab(t.id)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold",
                tab === t.id
                  ? "bg-[var(--lime)]/15 text-[var(--lime)]"
                  : "text-[var(--muted)]",
              )}
            >
              {t.icon}
              {t.label}
              {t.badge}
            </button>
          ))}
        </nav>
      </div>

      {error && (
        <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-center text-[11px] text-amber-200">
          {error}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <div className="animate-fade-up" key={tab}>
          {renderTab()}
        </div>
      </main>

      {me && def && (
        <div className="sticky bottom-0 z-20 hidden border-t border-[var(--border)] bg-[#070e17]/95 px-8 py-2 backdrop-blur-xl lg:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between text-[10px] text-[var(--muted)]">
            <span>
              {season.name} · {status.replace("_", " ")}
            </span>
            <span className="flex items-center gap-3">
              <span>Purse: {formatCr(season.purse - (state.franchises.find((f) => f.id === me.franchiseId)?.spent ?? 0))}</span>
              <span>{position > 0 ? `Position #${position}` : "Pre-season"}</span>
              <span className="flex items-center gap-1">
                <LiveDot /> Synced
              </span>
            </span>
          </div>
        </div>
      )}

      </div>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 sm:left-auto sm:right-6 sm:translate-x-0">
          <div className="panel flex items-start gap-2.5 border-[var(--lime)]/30 p-3.5 shadow-2xl">
            <ChevronDown size={15} className="mt-0.5 shrink-0 text-[var(--lime)]" />
            <p className="flex-1 text-xs leading-relaxed text-slate-200">{toast}</p>
            <button
              onClick={() => setToast(null)}
              className="text-[var(--muted)] hover:text-white"
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <PlayerProfile
        key={playerModal ?? "none"}
        season={season}
        state={state}
        playerId={playerModal}
        onClose={() => setPlayerModal(null)}
      />
      <MatchScorecard
        key={selectedMatch ?? "none"}
        season={season}
        state={state}
        matchId={selectedMatch}
        onClose={() => setSelectedMatch(null)}
      />
    </div>
  );
}

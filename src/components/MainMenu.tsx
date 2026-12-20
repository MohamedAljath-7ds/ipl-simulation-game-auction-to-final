"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  CircleDot,
  Copy,
  Globe2,
  Info,
  MapPin,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import type { RoomState, SeasonDef } from "@/lib/data/types";
import type { SavedSession } from "@/lib/shared";
import { cn, formatCr, initials } from "@/lib/shared";
import { Button, Chip, Panel, TeamBadge } from "./ui";

interface Props {
  seasons: Record<number, SeasonDef>;
  sessions: SavedSession[];
  pendingCode?: string;
  onCreate: (
    seasonYear: number,
    ownerName: string,
    franchiseId: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onJoin: (
    code: string,
    ownerName: string,
    franchiseId: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onResume: (s: SavedSession) => void;
  onDeleteSession: (code: string, token: string) => void;
}

export default function MainMenu({
  seasons,
  sessions,
  pendingCode = "",
  onCreate,
  onJoin,
  onResume,
  onDeleteSession,
}: Props) {
  const [year, setYear] = useState(2026);
  const [ownerName, setOwnerName] = useState("");
  const [franchiseId, setFranchiseId] = useState("csk");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [joinCode, setJoinCode] = useState(pendingCode);
  const [joinName, setJoinName] = useState("");
  const [preview, setPreview] = useState<RoomState | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinFranchise, setJoinFranchise] = useState<string>("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const season = seasons[year];
  const season2027 = seasons[2027];

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (pendingCode && !preview) {
      setJoinCode(pendingCode);
    }
  }, [pendingCode, preview]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const availableFranchises = useMemo(() => {
    if (!preview) return [];
    return preview.franchises.filter((f) => f.isAI);
  }, [preview]);

  async function findRoom(code: string) {
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      setPreviewError("Enter a valid room code.");
      return;
    }
    setPreviewError(null);
    setPreview(null);
    try {
      const res = await fetch(`/api/rooms/${clean}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setPreviewError(data.error ?? "Room not found.");
        return;
      }
      setPreview(data.state);
      setJoinCode(clean);
      setJoinFranchise("");
      setJoinError(null);
    } catch {
      setPreviewError("Could not reach the room. Try again.");
    }
  }

  async function submitCreate() {
    if (!ownerName.trim()) {
      setError("Enter your manager name.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onCreate(year, ownerName.trim(), franchiseId);
    if (!result.ok) setError(result.error ?? "Could not create room.");
    setBusy(false);
  }

  async function submitJoin() {
    if (!joinName.trim()) {
      setJoinError("Enter your manager name.");
      return;
    }
    if (!joinFranchise) {
      setJoinError("Choose an available franchise.");
      return;
    }
    setJoinBusy(true);
    setJoinError(null);
    const result = await onJoin(joinCode, joinName.trim(), joinFranchise);
    if (!result.ok) setJoinError(result.error ?? "Could not join room.");
    setJoinBusy(false);
  }

  return (
    <main className="min-h-screen">
      <section className="hero">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--lime)] text-[#0a1206] shadow-[0_8px_30px_rgba(200,245,66,0.3)]">
                <CircleDot size={24} strokeWidth={2.5} />
              </div>
              <div>
                <p className="font-display text-xl font-extrabold uppercase leading-none tracking-wide text-white">
                  Auction League
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--lime)]">
                  IPL Franchise Simulator
                </p>
              </div>
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <Chip tone="lime">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--lime)]" /> Live multiplayer
              </Chip>
              <Chip>PostgreSQL persistent</Chip>
            </div>
          </div>

          <div className="mt-14 max-w-3xl sm:mt-20">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.28em] text-[var(--lime)]">
              Season {year} · Ten franchises · One dynasty
            </p>
            <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.92] tracking-tight text-white sm:text-7xl">
              Build the squad.
              <br />
              <span className="text-[var(--lime)]">Own the season.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Take ownership of an IPL franchise. Retain your core, battle in a live
              server-authoritative auction, pick venue-aware XIs and fight through a full
              45-match tournament.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <Button size="lg" onClick={() => document.getElementById("create-room")?.scrollIntoView({ behavior: "smooth" })}>
                Create a room <ArrowRight size={16} />
              </Button>
              <Button
                size="lg"
                variant="secondary"
                onClick={() => document.getElementById("join-room")?.scrollIntoView({ behavior: "smooth" })}
              >
                Join with a code
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-6 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <Shield size={14} className="text-[var(--lime)]" /> Server-validated bids
              </span>
              <span className="flex items-center gap-1.5">
                <Globe2 size={14} className="text-[var(--lime)]" /> Venue-aware selections
              </span>
              <span className="flex items-center gap-1.5">
                <Trophy size={14} className="text-[var(--lime)]" /> Full tournament engine
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
          {/* Create room */}
          <Panel className="p-5 sm:p-6" >
            <div id="create-room" className="scroll-mt-24">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--lime)]">
                    New room
                  </p>
                  <h2 className="font-display text-2xl font-bold text-white">Create your franchise</h2>
                </div>
                <Chip tone="gold">
                  <Sparkles size={12} /> 2026 &amp; 2027
                </Chip>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                {[2026, 2027].map((y) => {
                  const s = seasons[y];
                  if (!s) return null;
                  return (
                    <button
                      key={y}
                      onClick={() => {
                        setYear(y);
                        setFranchiseId(s.franchises[0].id);
                      }}
                      className={cn(
                        "rounded-xl border p-3 text-left transition",
                        year === y
                          ? "border-[var(--lime)]/60 bg-[var(--lime)]/10"
                          : "border-[var(--border)] bg-white/[0.02] hover:border-[var(--border-strong)]",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-bold text-white">IPL {y}</span>
                        {y === 2027 && <Chip tone="lime">New pool</Chip>}
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--muted)]">
                        {s.players.length} players · {s.franchises.length} franchises
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-[var(--lime)]">
                        {formatCr(s.basePrices.premium)} premium · {formatCr(s.basePrices.regular)} regular
                      </p>
                    </button>
                  );
                })}
              </div>

              <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted)]">
                Choose your franchise
              </p>
              <div className="mt-2 grid max-h-[340px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {(season?.franchises ?? []).map((f) => {
                  const venue = season?.venues.find((v) => v.id === f.venueId);
                  const selected = franchiseId === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setFranchiseId(f.id)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition",
                        selected
                          ? "border-[var(--lime)]/60 bg-[var(--lime)]/10"
                          : "border-[var(--border)] bg-white/[0.02] hover:border-[var(--border-strong)]",
                      )}
                    >
                      <TeamBadge short={f.short} color={f.color} accent={f.accent} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">{f.name}</p>
                        <p className="flex items-center gap-1 text-[10px] text-[var(--muted)]">
                          <MapPin size={10} /> {venue?.city}
                        </p>
                      </div>
                      {selected && <ChevronRight size={14} className="ml-auto text-[var(--lime)]" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted)]">
                    Manager name
                  </label>
                  <input
                    className="input mt-1.5"
                    placeholder="e.g. Virat & Co"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    maxLength={40}
                  />
                </div>
                <Button size="lg" onClick={submitCreate} disabled={busy || !season}>
                  {busy ? "Creating…" : "Create room"}
                  <ArrowRight size={16} />
                </Button>
              </div>
              {error && (
                <p className="mt-2 rounded-lg bg-[var(--danger)]/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </p>
              )}
            </div>
          </Panel>

          {/* Join + resume */}
          <div className="space-y-5">
            <Panel className="p-5 sm:p-6">
              <div id="join-room" className="scroll-mt-24">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--lime)]">
                  Multiplayer
                </p>
                <h2 className="font-display text-2xl font-bold text-white">Join a room</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Enter the 6-character room code shared by your friends.
                </p>
                <div className="mt-4 flex gap-2">
                  <input
                    className="input uppercase"
                    placeholder="ROOM CODE"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                    maxLength={6}
                  />
                  <Button variant="secondary" onClick={() => findRoom(joinCode)} disabled={joinBusy}>
                    Find
                  </Button>
                </div>
                {previewError && (
                  <p className="mt-2 text-xs text-red-300">{previewError}</p>
                )}

                {preview && (
                  <div className="mt-4 rounded-xl border border-[var(--border)] bg-black/20 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        Room {preview.code} · IPL {preview.seasonYear}
                      </span>
                      <Chip tone={preview.status === "lobby" ? "lime" : "default"}>
                        {preview.status}
                      </Chip>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      {preview.franchises.filter((f) => !f.isAI).length} human owners ·{" "}
                      {preview.franchises.filter((f) => f.isAI).length} AI franchises available
                    </p>
                    {preview.status !== "lobby" ? (
                      <p className="mt-2 text-xs text-amber-300">
                        This room has already started. New owners cannot join mid-season.
                      </p>
                    ) : (
                      <>
                        <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted)]">
                          Claim a franchise
                        </p>
                        <div className="mt-2 grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto pr-1">
                          {availableFranchises.map((f) => {
                            const def = season?.franchises.find((x) => x.id === f.id) ?? seasons[preview.seasonYear]?.franchises.find((x) => x.id === f.id);
                            const selected = joinFranchise === f.id;
                            return (
                              <button
                                key={f.id}
                                onClick={() => setJoinFranchise(f.id)}
                                className={cn(
                                  "flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition",
                                  selected
                                    ? "border-[var(--lime)]/60 bg-[var(--lime)]/10"
                                    : "border-[var(--border)] hover:border-[var(--border-strong)]",
                                )}
                              >
                                <TeamBadge
                                  short={def?.short ?? f.id.toUpperCase()}
                                  color={def?.color ?? "#334155"}
                                  accent={def?.accent ?? "#94a3b8"}
                                  size="xs"
                                />
                                <span className="truncate text-[11px] font-semibold text-white">
                                  {def?.name ?? f.id}
                                </span>
                                <span className="ml-auto text-[10px] text-[var(--muted)]">AI</span>
                              </button>
                            );
                          })}
                        </div>
                        <input
                          className="input mt-3"
                          placeholder="Your manager name"
                          value={joinName}
                          onChange={(e) => setJoinName(e.target.value)}
                          maxLength={40}
                        />
                        <Button
                          className="mt-2 w-full"
                          onClick={submitJoin}
                          disabled={joinBusy || !joinFranchise}
                        >
                          {joinBusy ? "Joining…" : "Join room"}
                          <Users size={15} />
                        </Button>
                        {joinError && (
                          <p className="mt-2 text-xs text-red-300">{joinError}</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </Panel>

            <Panel className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">Saved sessions</h3>
                <Chip>{sessions.length}</Chip>
              </div>
              {sessions.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--muted)]">
                  Your rooms are saved in this browser. Create or join a room to see them here.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {sessions.map((s) => {
                    const def = seasons[s.seasonYear]?.franchises.find((f) => f.id === s.franchiseId);
                    return (
                      <div
                        key={`${s.code}-${s.token}`}
                        className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-white/[0.02] p-2.5"
                      >
                        <TeamBadge
                          short={def?.short ?? s.franchiseId.toUpperCase()}
                          color={def?.color ?? "#334155"}
                          accent={def?.accent ?? "#94a3b8"}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <button
                            onClick={() => onResume(s)}
                            className="block truncate text-left text-xs font-semibold text-white hover:text-[var(--lime)]"
                          >
                            {s.code} · {s.ownerName}
                          </button>
                          <p className="text-[10px] text-[var(--muted)]">
                            {def?.name ?? s.franchiseId} · IPL {s.seasonYear}
                          </p>
                        </div>
                        <button
                          onClick={() => onDeleteSession(s.code, s.token)}
                          className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-white/10 hover:text-red-300"
                          aria-label="Remove session"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>
        </div>

        {/* How it works */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: <Shield size={18} />,
              title: "Claim & retain",
              text: "Pick one of ten franchises and protect up to three core players before the auction.",
            },
            {
              icon: <CircleDot size={18} />,
              title: "Battle the auction",
              text: "Live bidding with purses, squad slots, overseas limits and strategic AI owners.",
            },
            {
              icon: <Globe2 size={18} />,
              title: "Read the pitch",
              text: "Every fixture gets fresh conditions. Build a XI for the surface, not the stadium label.",
            },
            {
              icon: <Trophy size={18} />,
              title: "Play the tournament",
              text: "45 league matches, NRR, Qualifier 1, Eliminator, Qualifier 2 and the final.",
            },
          ].map((s) => (
            <Panel key={s.title} className="p-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--lime)]/10 text-[var(--lime)]">
                {s.icon}
              </div>
              <p className="mt-2.5 font-display text-base font-bold text-white">{s.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">{s.text}</p>
            </Panel>
          ))}
        </div>

        {/* Data notice */}
        <Panel className="mt-6 border-[var(--border)] p-4 sm:p-5">
          <div className="flex gap-3">
            <Info size={18} className="mt-0.5 shrink-0 text-[var(--gold)]" />
            <div>
              <p className="font-display text-base font-bold text-white">Data integrity notice</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">
                {season?.notice ??
                  "Player ratings, form and venue history are simulated game values. No real auction results are reproduced."}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                {season2027
                  ? `The 2027 pool has ${season2027.players.length} players with its own base prices, ages and retention shortlists.`
                  : ""}
                {" "}Verified historical auction replay is not included in this build; the fantasy auction is fully playable.
              </p>
            </div>
          </div>
        </Panel>

        <Panel className="mt-4 border-[var(--border)] p-4 sm:p-5">
          <div className="flex gap-3">
            <Info size={18} className="mt-0.5 shrink-0 text-[var(--lime)]" />
            <div>
              <p className="font-display text-base font-bold text-white">Build status</p>
              <div className="mt-2 grid gap-2 text-[11px] leading-relaxed sm:grid-cols-2">
                <p className="text-[var(--muted)]">
                  <span className="font-semibold text-[var(--lime)]">Included:</span> fantasy auction,
                  retention, venue-aware XI selection, full tournament, multiplayer rooms, saved
                  sessions, strategic AI owners and server-side validation.
                </p>
                <p className="text-[var(--muted)]">
                  <span className="font-semibold text-amber-300">Foundation only:</span> verified
                  historical auction replay (not included — no verified auction dataset),
                  multi-season player carry-over (development ratings are modelled, but players do
                  not move between seasons), explicit bowling rotation selection (the engine rotates
                  by phase fit), and ball-by-ball playback (the simulation runs server-side and
                  presents phase scores, scorecards and an over timeline).
                </p>
              </div>
            </div>
          </div>
        </Panel>

        <footer className="flex flex-wrap items-center justify-between gap-3 py-8 text-[11px] text-[var(--muted)]">
          <p className="flex items-center gap-1.5">
            <Trophy size={13} /> Auction League · Multiplayer IPL Franchise Simulator
          </p>
          <p>
            {seasons[2026]?.players.length ?? 0} + {seasons[2027]?.players.length ?? 0} season players ·{" "}
            {seasons[2026]?.venues.length ?? 0} venues · PostgreSQL persistence
          </p>
        </footer>
      </div>
    </main>
  );
}

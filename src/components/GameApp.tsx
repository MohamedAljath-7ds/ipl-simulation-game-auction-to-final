"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomResponse, RoomState, SeasonDef } from "@/lib/data/types";
import type { SavedSession, TabId } from "@/lib/shared";
import { CircleDot } from "lucide-react";
import MainMenu from "./MainMenu";
import GameShell from "./GameShell";

const STORAGE_KEY = "auction_league_sessions_v1";

interface ApiRoomResponse {
  state?: RoomState;
  me?: RoomResponse["me"];
  feed?: string[];
  ok?: boolean;
  error?: string;
  token?: string;
  notice?: string;
}

function LoadingScreen({ label }: { label?: string }) {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--lime)] text-[#0a1206] shadow-[0_10px_40px_rgba(200,245,66,0.25)]">
          <CircleDot size={30} strokeWidth={2.5} />
        </div>
        <div>
          <p className="font-display text-2xl font-extrabold uppercase text-white">Auction League</p>
          <p className="mt-1 text-xs text-[var(--muted)]">{label ?? "Loading the season…"}</p>
        </div>
        <div className="h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
          <div className="shimmer h-full w-full rounded-full" />
        </div>
      </div>
    </main>
  );
}

export default function GameApp() {
  const [seasons, setSeasons] = useState<Record<number, SeasonDef>>({});
  const [seasonsError, setSeasonsError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [session, setSession] = useState<SavedSession | null>(null);
  const [room, setRoom] = useState<RoomResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [roomLoading, setRoomLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("dashboard");
  const [selectedMatch, setSelectedMatch] = useState<string | null>(null);
  const [playerModal, setPlayerModal] = useState<string | null>(null);
  const [pendingCode, setPendingCode] = useState("");
  const lastStatusRef = useRef<string | null>(null);

  /* Load the two season databases once. */
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      [2026, 2027].map(async (year) => {
        const res = await fetch(`/api/season?year=${year}`, { cache: "no-store" });
        if (!res.ok) throw new Error("Season failed to load");
        const data = (await res.json()) as { season: SeasonDef };
        return [year, data.season] as const;
      }),
    )
      .then((entries) => {
        if (cancelled) return;
        setSeasons(Object.fromEntries(entries));
        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setSeasonsError(e instanceof Error ? e.message : "Could not load season data");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Restore saved sessions and the invite-room URL parameter. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    let restored: SavedSession[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) restored = JSON.parse(raw) as SavedSession[];
    } catch {
      restored = [];
    }
    setSessions(restored);
    const params = new URLSearchParams(window.location.search);
    const code = params.get("room")?.toUpperCase();
    if (code) {
      setPendingCode(code);
      const saved = restored.find((s) => s.code === code);
      if (saved) {
        setSession(saved);
        setPendingCode("");
      }
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const saveSession = useCallback((s: SavedSession) => {
    setSession(s);
    setSessions((prev) => {
      const next = [s, ...prev.filter((x) => !(x.code === s.code && x.token === s.token))];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    const url = new URL(window.location.href);
    url.searchParams.set("room", s.code);
    window.history.replaceState({}, "", url.toString());
  }, []);

  const clearSession = useCallback(() => {
    setSession(null);
    setRoom(null);
    lastStatusRef.current = null;
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState({}, "", url.toString());
  }, []);

  const refresh = useCallback(
    async (s: SavedSession) => {
      try {
        const res = await fetch(`/api/rooms/${s.code}?token=${encodeURIComponent(s.token)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (res.status === 404) {
            setToast("That room no longer exists.");
            clearSession();
          }
          return;
        }
        const data = (await res.json()) as ApiRoomResponse;
        if (data.state) {
          setRoom({ state: data.state, me: data.me ?? null, notice: data.notice });
        }
        setError(null);
      } catch {
        setError("Connection lost. Retrying…");
      } finally {
        setRoomLoading(false);
      }
    },
    [clearSession],
  );

  /* Poll the authoritative room state so every owner sees the same auction. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!session) return;
    setRoomLoading(true);
    refresh(session);
    const id = setInterval(() => refresh(session), 2000);
    return () => clearInterval(id);
  }, [session, refresh]);
  /* eslint-enable react-hooks/set-state-in-effect */

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!room) return;
    const status = room.state.status;
    if (lastStatusRef.current === status) return;
    lastStatusRef.current = status;
    if (status === "lobby") setTab("lobby");
    else if (status === "auction") setTab("auction");
    else if (status === "playoffs" || status === "final") setTab("playoffs");
    else setTab("dashboard");
  }, [room]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(id);
  }, [toast]);

  const doAction = useCallback(
    async (action: string, payload: Record<string, unknown> = {}) => {
      if (!session) return { ok: false, error: "No active session." };
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/rooms/${session.code}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: session.token, action, payload }),
        });
        const data = (await res.json()) as ApiRoomResponse;
        if (data.token && data.token !== session.token) {
          const updated = { ...session, token: data.token };
          saveSession(updated);
          setSession(updated);
        }
        if (data.state) {
          setRoom({ state: data.state, me: data.me ?? null, notice: data.notice });
        }
        if (data.error) {
          setToast(data.error);
          return { ok: false, error: data.error };
        }
        if (Array.isArray(data.feed) && data.feed.length) {
          setToast(data.feed[data.feed.length - 1]);
        } else if (data.ok) {
          const latest = data.state?.feed?.[0]?.message;
          setToast(latest ?? "Action completed.");
        }
        return { ok: true };
      } catch {
        const msg = "Network error. Try again.";
        setToast(msg);
        return { ok: false, error: msg };
      } finally {
        setBusy(false);
      }
    },
    [session, saveSession],
  );

  const createRoom = useCallback(
    async (seasonYear: number, ownerName: string, franchiseId: string) => {
      setBusy(true);
      try {
        const res = await fetch("/api/rooms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seasonYear, ownerName, franchiseId }),
        });
        const data = (await res.json()) as ApiRoomResponse & { code?: string; token?: string };
        if (!res.ok || !data.code || !data.token || !data.state) {
          const msg = data.error ?? "Could not create room.";
          setToast(msg);
          return { ok: false, error: msg };
        }
        const newState = data.state;
        const s: SavedSession = {
          code: data.code,
          token: data.token,
          franchiseId,
          ownerName,
          seasonYear,
        };
        saveSession(s);
        setSession(s);
        setRoom({ state: newState, me: data.me ?? null });
        setTab("lobby");
        return { ok: true };
      } catch {
        setToast("Network error. Try again.");
        return { ok: false, error: "Network error." };
      } finally {
        setBusy(false);
      }
    },
    [saveSession],
  );

  const joinRoom = useCallback(
    async (code: string, ownerName: string, franchiseId: string) => {
      setBusy(true);
      try {
        const clean = code.toUpperCase();
        const res = await fetch(`/api/rooms/${clean}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: "",
            action: "join",
            payload: { name: ownerName, franchiseId },
          }),
        });
        const data = (await res.json()) as ApiRoomResponse;
        if (!data.ok || !data.token || !data.state) {
          const msg = data.error ?? "Could not join room.";
          setToast(msg);
          return { ok: false, error: msg };
        }
        const s: SavedSession = {
          code: clean,
          token: data.token,
          franchiseId,
          ownerName,
          seasonYear: data.state.seasonYear,
        };
        saveSession(s);
        setSession(s);
        setRoom({ state: data.state, me: data.me ?? null });
        setTab("lobby");
        return { ok: true };
      } catch {
        setToast("Network error. Try again.");
        return { ok: false, error: "Network error." };
      } finally {
        setBusy(false);
      }
    },
    [saveSession],
  );

  const resume = useCallback(
    (s: SavedSession) => {
      saveSession(s);
      setSession(s);
    },
    [saveSession],
  );

  const deleteSession = useCallback(
    (code: string, token: string) => {
      const next = sessions.filter((s) => !(s.code === code && s.token === token));
      setSessions(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      if (session && session.code === code && session.token === token) clearSession();
    },
    [sessions, session, clearSession],
  );

  if (loading) return <LoadingScreen />;
  if (seasonsError) {
    return (
      <main className="grid min-h-screen place-items-center px-6 text-center">
        <div>
          <p className="font-display text-2xl font-bold text-white">Could not load the season data</p>
          <p className="mt-2 text-sm text-[var(--muted)]">{seasonsError}</p>
          <button
            className="btn btn-primary mt-5"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <MainMenu
        seasons={seasons}
        sessions={sessions}
        pendingCode={pendingCode}
        onCreate={createRoom}
        onJoin={joinRoom}
        onResume={resume}
        onDeleteSession={deleteSession}
      />
    );
  }

  if (!room) return <LoadingScreen label={`Connecting to room ${session.code}…`} />;

  const season = seasons[room.state.seasonYear];
  if (!season) return <LoadingScreen label="Loading season data…" />;

  return (
    <GameShell
      season={season}
      room={room}
      sessions={sessions.filter((s) => s.code === room.state.code)}
      activeSession={session}
      tab={tab}
      onTab={setTab}
      onAction={doAction}
      onRefresh={() => refresh(session)}
      onSwitchSession={resume}
      onLeave={clearSession}
      selectedMatch={selectedMatch}
      setSelectedMatch={setSelectedMatch}
      playerModal={playerModal}
      setPlayerModal={setPlayerModal}
      toast={toast}
      setToast={setToast}
      error={error}
      roomLoading={roomLoading}
      busy={busy}
    />
  );
}

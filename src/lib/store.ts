import { db } from "@/db";
import { rooms, seasonSnapshots } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { RoomState, SeasonDef } from "@/lib/data/types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export async function loadRoom(code: string): Promise<RoomState | null> {
  const rows = await db.select().from(rooms).where(eq(rooms.code, code)).limit(1);
  return rows[0]?.state ?? null;
}

export async function saveRoom(state: RoomState): Promise<void> {
  await db
    .insert(rooms)
    .values({
      code: state.code,
      seasonYear: state.seasonYear,
      status: state.status,
      state,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: rooms.code,
      set: {
        status: state.status,
        state,
        updatedAt: new Date(),
      },
    });
}

export async function ensureSeasonSnapshot(season: SeasonDef): Promise<void> {
  await db
    .insert(seasonSnapshots)
    .values({
      year: season.year,
      label: season.name,
      snapshot: JSON.parse(JSON.stringify(season)),
    })
    .onConflictDoUpdate({
      target: seasonSnapshots.year,
      set: { label: season.name, snapshot: JSON.parse(JSON.stringify(season)) },
    });
}

const queues = new Map<string, Promise<void>>();

/** Serialise mutations per room so simultaneous polls cannot double-advance. */
export async function withRoomLock<T>(code: string, fn: () => Promise<T>): Promise<T> {
  const prev = queues.get(code) ?? Promise.resolve();
  let resolve!: () => void;
  const current = new Promise<void>((r) => {
    resolve = r;
  });
  const tail = prev.then(() => current);
  queues.set(code, tail);
  await prev;
  try {
    return await fn();
  } finally {
    resolve();
    if (queues.get(code) === tail) queues.delete(code);
  }
}

export async function generateRoomCode(): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    const existing = await loadRoom(code);
    if (!existing) return code;
  }
  throw new Error("Could not allocate a room code. Try again.");
}

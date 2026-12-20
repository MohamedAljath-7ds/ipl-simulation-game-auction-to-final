import { NextResponse } from "next/server";
import { getSeason } from "@/lib/data/seasons";
import type { SeasonYear } from "@/lib/data/types";
import { createRoom, getResponse } from "@/lib/engine/room";
import {
  ensureSeasonSnapshot,
  generateRoomCode,
  saveRoom,
  withRoomLock,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const seasonYear: SeasonYear = Number(body.seasonYear) === 2027 ? 2027 : 2026;
    const season = getSeason(seasonYear);
    const ownerName = String(body.ownerName ?? "").trim().slice(0, 40);
    const franchiseId = String(body.franchiseId ?? "");

    if (!ownerName) {
      return NextResponse.json({ error: "Enter your manager name." }, { status: 400 });
    }
    if (!season.franchises.some((f) => f.id === franchiseId)) {
      return NextResponse.json({ error: "Choose a franchise." }, { status: 400 });
    }

    const token = crypto.randomUUID();
    const code = await generateRoomCode();
    const state = createRoom({ code, season, ownerName, franchiseId, token });

    await withRoomLock(code, async () => {
      await ensureSeasonSnapshot(season);
      await saveRoom(state);
    });

    return NextResponse.json({ code, token, ...getResponse(state, token) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create room" },
      { status: 500 },
    );
  }
}

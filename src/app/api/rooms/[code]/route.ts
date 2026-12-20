import { NextResponse } from "next/server";
import { getSeason } from "@/lib/data/seasons";
import { advanceRoom, getResponse, handleAction } from "@/lib/engine/room";
import { loadRoom, saveRoom, withRoomLock } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const roomCode = code.toUpperCase();
  const token = new URL(req.url).searchParams.get("token") ?? undefined;
  const existing = await loadRoom(roomCode);
  if (!existing) {
    return NextResponse.json({ error: "Room not found. Check the code." }, { status: 404 });
  }
  const season = getSeason(existing.seasonYear);

  const result = await withRoomLock(roomCode, async () => {
    const fresh = (await loadRoom(roomCode)) ?? existing;
    const feed = advanceRoom(fresh, season);
    await saveRoom(fresh);
    return { response: getResponse(fresh, token), feed };
  });

  return NextResponse.json({ ...result.response, feed: result.feed });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const roomCode = code.toUpperCase();
  const body = (await req.json()) as Record<string, unknown>;
  const token = String(body.token ?? "");
  const action = String(body.action ?? "");
  const payload = (body.payload ?? {}) as Record<string, unknown>;

  const existing = await loadRoom(roomCode);
  if (!existing) {
    return NextResponse.json({ error: "Room not found. Check the code." }, { status: 404 });
  }
  const season = getSeason(existing.seasonYear);

  const result = await withRoomLock(roomCode, async () => {
    const fresh = (await loadRoom(roomCode)) ?? existing;
    const actionResult = handleAction(fresh, season, token, action, payload);
    const feed = actionResult.ok ? advanceRoom(fresh, season) : [];
    await saveRoom(fresh);
    const effectiveToken = actionResult.token ?? token;
    return {
      actionResult,
      feed,
      response: getResponse(fresh, effectiveToken),
      effectiveToken,
    };
  });

  return NextResponse.json({
    ok: result.actionResult.ok,
    error: result.actionResult.error,
    token: result.effectiveToken,
    ...result.response,
    feed: result.feed,
  });
}

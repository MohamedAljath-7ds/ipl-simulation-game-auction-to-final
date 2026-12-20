import { NextResponse } from "next/server";
import { getSeason } from "@/lib/data/seasons";
import type { SeasonYear } from "@/lib/data/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const yearParam = Number(new URL(req.url).searchParams.get("year"));
  const year: SeasonYear = yearParam === 2027 ? 2027 : 2026;
  return NextResponse.json({ season: getSeason(year) });
}

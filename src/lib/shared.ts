import type { PlayerDef, Role } from "@/lib/data/types";

export type TabId =
  | "lobby"
  | "dashboard"
  | "squad"
  | "auction"
  | "match"
  | "table"
  | "fixtures"
  | "playoffs"
  | "stats";

export interface SavedSession {
  code: string;
  token: string;
  franchiseId: string;
  ownerName: string;
  seasonYear: number;
}

export function cn(...args: (string | false | null | undefined)[]): string {
  return args.filter(Boolean).join(" ");
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export const COUNTRY_NAMES: Record<string, string> = {
  IND: "India",
  AUS: "Australia",
  ENG: "England",
  SA: "South Africa",
  NZ: "New Zealand",
  SL: "Sri Lanka",
  AFG: "Afghanistan",
  WI: "West Indies",
  BAN: "Bangladesh",
  NEP: "Nepal",
};

export const ROLE_LABEL: Record<Role, string> = {
  BAT: "Batter",
  BWL: "Bowler",
  ALL: "All-rounder",
  WK: "Wicketkeeper",
};

export const ROLE_COLOR: Record<Role, string> = {
  BAT: "#38bdf8",
  BWL: "#fb923c",
  ALL: "#c8f542",
  WK: "#a78bfa",
};

export function formatINR(valueInCrore: number): string {
  const value = Math.round(valueInCrore * 10000) / 10000;
  if (value >= 1) return `₹${value.toFixed(2)} Cr`;
  if (value >= 0.01) {
    const lakh = Math.round(value * 100 * 100) / 100;
    return `₹${Number.isInteger(lakh) ? lakh.toFixed(0) : lakh.toFixed(2)} L`;
  }
  const rupees = Math.round(value * 10000000);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

export const formatCr = formatINR;

export function formatMoney(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `₹${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}`;
}

export function oversLabel(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

export function runRate(runs: number, balls: number): string {
  if (balls <= 0) return "0.00";
  return ((runs * 6) / balls).toFixed(2);
}

export function ratingTone(rating: number): string {
  if (rating >= 85) return "text-[#c8f542]";
  if (rating >= 75) return "text-[#34d399]";
  if (rating >= 65) return "text-[#fbbf24]";
  return "text-[#94a3b8]";
}

export function ratingColor(rating: number): string {
  if (rating >= 85) return "#c8f542";
  if (rating >= 75) return "#34d399";
  if (rating >= 65) return "#fbbf24";
  return "#94a3b8";
}

export function playerName(season: { players: PlayerDef[] }, id: string): string {
  return season.players.find((p) => p.id === id)?.name ?? id;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { RoomState } from "@/lib/data/types";

/**
 * Game rooms are the persistent unit of play. The entire authoritative game
 * state (franchises, squads, auction, fixtures, scorecards) is stored as a
 * versioned JSON document so a single transaction can advance the whole
 * simulation and guarantee that the points table, scorecards and tournament
 * always agree with one another.
 */
export const rooms = pgTable("rooms", {
  code: text("code").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  status: text("status").notNull(),
  state: jsonb("state").$type<RoomState>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Append-only audit/event feed used by the live auction and match centre. */
export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  roomCode: text("room_code").notNull(),
  kind: text("kind").notNull(),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Season snapshots are persisted so every room references an immutable copy of
 * the player pool, retention lists and venue data it was created with. This
 * guarantees that a live season can never be silently mixed with another one.
 */
export const seasonSnapshots = pgTable("season_snapshots", {
  year: integer("year").primaryKey(),
  label: text("label").notNull(),
  snapshot: jsonb("snapshot").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

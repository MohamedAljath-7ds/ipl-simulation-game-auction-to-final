export type Role = "BAT" | "BWL" | "ALL" | "WK";
export type BaseCategory = "premium" | "regular";
export type SeasonYear = 2026 | 2027;

export interface PlayerAttributes {
  technique: number;
  power: number;
  rotation: number;
  composure: number;
  pace: number;
  spin: number;
  swing: number;
  seam: number;
  bounce: number;
  variation: number;
  control: number;
  yorker: number;
  pp: number;
  middle: number;
  death: number;
  fielding: number;
  keeping: number;
  fitness: number;
  consistency: number;
  temperament: number;
}

export interface PlayerDef {
  id: string;
  name: string;
  country: string;
  role: Role;
  battingStyle: string;
  bowlingStyle: string;
  age: number;
  archetype: string;
  basePrice: number;
  baseCategory: BaseCategory;
  attributes: PlayerAttributes;
  potential: number;
  form: number;
  fitness: number;
  generated?: boolean;
}

export interface VenuePitch {
  bounce: number;
  pace: number;
  spin: number;
  batting: number;
  dew: number;
}

export interface VenueDef {
  id: string;
  name: string;
  city: string;
  surface: string;
  pitch: VenuePitch;
  boundaries: { straight: number; square: number };
  notes: string;
}

export interface FranchiseDef {
  id: string;
  name: string;
  short: string;
  city: string;
  venueId: string;
  color: string;
  accent: string;
  shortlist: string[];
  strategy: string;
}

export interface SeasonDef {
  year: SeasonYear;
  name: string;
  purse: number;
  squadLimit: number;
  minimumSquad: number;
  retentionMax: number;
  overseasLimit: number;
  basePrices: { premium: number; regular: number };
  mode: "fantasy";
  franchises: FranchiseDef[];
  venues: VenueDef[];
  players: PlayerDef[];
  rules: string[];
  notice: string;
}

export interface SquadEntry {
  playerId: string;
  price: number;
  source: "retained" | "auction" | "wildcard";
}

export interface FranchiseState {
  id: string;
  ownerToken?: string;
  ownerName?: string;
  isAI: boolean;
  strategy: string;
  retained: string[];
  squad: SquadEntry[];
  spent: number;
}

export interface AuctionBid {
  franchiseId: string;
  amount: number;
  ts: number;
  ai: boolean;
}

export interface AuctionState {
  lots: string[];
  index: number;
  currentPlayerId: string | null;
  currentBid: number;
  highBidderId: string | null;
  timerEndsAt: number;
  lotStartedAt: number;
  lastAiTick: number;
  bids: AuctionBid[];
  sold: { playerId: string; franchiseId: string; price: number }[];
  unsold: string[];
  status: "active" | "complete";
  autoResolved?: boolean;
  lastEvent?: string;
}

export interface PlayerDynamic {
  form: number;
  fitness: number;
  runs: number;
  balls: number;
  wickets: number;
  matches: number;
}

export interface Lineup {
  xi: string[];
  captain: string;
  viceCaptain: string;
  impactPlayer: string;
  battingOrder: string[];
  submittedAt: number;
}

export type MatchStage = "league" | "q1" | "elim" | "q2" | "final";

export interface MatchConditions {
  surface: string;
  bounce: number;
  pace: number;
  spin: number;
  batting: number;
  dew: number;
  boundaryStraight: number;
  boundarySquare: number;
  weather: string;
  report: string;
}

export interface InningsBatter {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissal: string;
  order: number;
  dnb?: boolean;
}

export interface InningsBowler {
  playerId: string;
  name: string;
  balls: number;
  maidens: number;
  runs: number;
  wickets: number;
  dots: number;
}

export interface FallOfWicket {
  wicket: number;
  runs: number;
  over: string;
  playerId: string;
  name: string;
}

export interface Partnership {
  playerIds: [string, string];
  runs: number;
  balls: number;
  ended: boolean;
}

export interface PhaseScore {
  phase: "Powerplay" | "Middle overs" | "Death overs";
  overs: string;
  runs: number;
  wickets: number;
}

export interface InningsState {
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  balls: number;
  target?: number;
  batting: InningsBatter[];
  bowling: InningsBowler[];
  extras: number;
  fow: FallOfWicket[];
  partnerships: Partnership[];
  phaseScores: PhaseScore[];
  topPerformers: { batting: string[]; bowling: string[] };
  timeline: { over: number; text: string; runs: number; wicket: boolean }[];
}

export interface SuperOverState {
  scores: number[];
  winnerId: string;
  detail: string;
}

export interface MatchResult {
  matchId: string;
  venueId: string;
  conditions: MatchConditions;
  toss: { winnerId: string; decision: string };
  innings: InningsState[];
  result: {
    winnerId: string | null;
    loserId: string | null;
    margin: string;
    tied: boolean;
    superOver?: SuperOverState;
  };
  pom: { playerId: string; name: string; teamId: string; line: string };
  timeline: { over: number; text: string; runs: number; wicket: boolean }[];
  simulatedAt: number;
}

export interface MatchState {
  id: string;
  stage: MatchStage;
  round: number;
  homeId: string;
  awayId: string;
  venueId: string;
  conditions: MatchConditions;
  status: "scheduled" | "lineups" | "simulated";
  lineups: Record<string, Lineup>;
  lineupSubmitted?: Record<string, boolean>;
  result?: MatchResult;
}

export interface RoomState {
  version: number;
  code: string;
  seasonYear: SeasonYear;
  mode: "fantasy";
  seed: number;
  hostToken?: string;
  status: "lobby" | "auction" | "league" | "playoffs" | "final" | "complete";
  createdAt: number;
  franchises: FranchiseState[];
  dynamicPlayers: Record<string, PlayerDynamic>;
  retention: { submitted: Record<string, string[]>; auto: boolean };
  auction: AuctionState | null;
  matches: MatchState[];
  round: number;
  stage: MatchStage | "complete";
  championId?: string;
  feed: { id: number; kind: string; message: string; ts: number }[];
  nextFeedId: number;
}

export interface RoomResponse {
  state: RoomState;
  me: {
    franchiseId: string;
    ownerName: string;
    token: string;
    isHost: boolean;
  } | null;
  notice?: string;
}

import type { PlayerAttributes, PlayerDef, Role, SeasonYear } from "./types";

/* ------------------------------------------------------------------ *
 *  Skill archetypes
 *  Every player is generated from a role archetype plus a stable seed.
 *  Ratings are simulated game values — they are NOT official statistics.
 * ------------------------------------------------------------------ */

const BASE: PlayerAttributes = {
  technique: 55,
  power: 55,
  rotation: 55,
  composure: 62,
  pace: 42,
  spin: 38,
  swing: 42,
  seam: 42,
  bounce: 42,
  variation: 42,
  control: 48,
  yorker: 32,
  pp: 52,
  middle: 55,
  death: 55,
  fielding: 60,
  keeping: 32,
  fitness: 88,
  consistency: 66,
  temperament: 66,
};

const ARCHETYPES: Record<string, Partial<PlayerAttributes>> = {
  anchor: {
    technique: 90, power: 64, rotation: 76, composure: 90,
    pp: 52, middle: 90, death: 58, temperament: 90, consistency: 82,
  },
  power: {
    technique: 62, power: 94, rotation: 56, composure: 62,
    pp: 78, middle: 60, death: 90, temperament: 60, consistency: 62,
  },
  classicrota: {
    technique: 84, power: 54, rotation: 94, composure: 78,
    pp: 82, middle: 84, death: 54, consistency: 84,
  },
  finisher: {
    technique: 60, power: 92, rotation: 54, composure: 56,
    pp: 44, middle: 56, death: 94, temperament: 58,
  },
  keeper: {
    technique: 72, power: 70, rotation: 66, composure: 68,
    keeping: 94, fielding: 90, pp: 70, middle: 68, death: 70,
  },
  allrounderbat: {
    technique: 78, power: 78, rotation: 72, composure: 76,
    pace: 56, spin: 40, control: 68, variation: 64,
    pp: 62, middle: 78, death: 82, consistency: 76,
  },
  allrounderbowl: {
    technique: 64, power: 62, rotation: 68, composure: 68,
    pace: 76, spin: 55, control: 84, variation: 82, bounce: 68,
    pp: 78, middle: 84, death: 82, fitness: 90, consistency: 78,
  },
  pacegoodlength: {
    pace: 84, seam: 82, swing: 56, bounce: 66, control: 86,
    variation: 62, yorker: 46, pp: 78, middle: 90, death: 54,
    consistency: 82,
  },
  deathbowler: {
    pace: 88, seam: 72, bounce: 80, control: 76, variation: 84,
    yorker: 94, pp: 44, middle: 62, death: 95, consistency: 72,
  },
  leftarmswing: {
    pace: 78, swing: 94, seam: 74, control: 82, variation: 68,
    pp: 92, middle: 78, death: 62, bounce: 64,
  },
  legspin: {
    spin: 94, variation: 90, control: 80, bounce: 38,
    pp: 76, middle: 90, death: 72, pace: 38,
  },
  offspin: {
    spin: 86, variation: 80, control: 86, bounce: 42,
    pp: 66, middle: 86, death: 64,
  },
  spin: {
    spin: 84, variation: 76, control: 82, bounce: 40,
    pp: 62, middle: 84, death: 62,
  },
  yorker: {
    pace: 90, seam: 78, bounce: 84, control: 78, variation: 88,
    yorker: 96, pp: 46, middle: 64, death: 94,
  },
};

/* ------------------------------------------------------------------ *
 *  Registry. [name, country, role, archetype, 2026 base, 2026 age]
 *  2027 uses its own inclusion list, additions and price/age overrides.
 * ------------------------------------------------------------------ */

type Seed = [string, string, Role, string, number, number];

const REGISTRY: Seed[] = [
  // Batters & wicketkeepers
  ["Shubman Gill", "IND", "BAT", "power", 20, 24],
  ["Virat Kohli", "IND", "BAT", "anchor", 20, 37],
  ["Rohit Sharma", "IND", "BAT", "anchor", 20, 38],
  ["Ruturaj Gaikwad", "IND", "BAT", "anchor", 20, 29],
  ["Suryakumar Yadav", "IND", "BAT", "power", 20, 36],
  ["Shreyas Iyer", "IND", "BAT", "anchor", 20, 31],
  ["Tilak Varma", "IND", "BAT", "anchor", 15, 27],
  ["Abhishek Sharma", "IND", "BAT", "power", 20, 25],
  ["Yashasvi Jaiswal", "IND", "BAT", "power", 15, 23],
  ["Sai Sudharsan", "IND", "BAT", "classicrota", 15, 24],
  ["Rinku Singh", "IND", "BAT", "finisher", 15, 28],
  ["Nishant Sindhu", "IND", "BAT", "anchor", 4, 32],
  ["Yash Dhull", "IND", "BAT", "classicrota", 4, 24],
  ["Tanush Kotian", "IND", "BAT", "power", 2, 21],
  ["Karun Nair", "IND", "BAT", "anchor", 4, 32],
  ["Rahul Tripathi", "IND", "BAT", "classicrota", 8, 31],
  ["Aiden Markram", "SA", "BAT", "anchor", 15, 30],
  ["David Miller", "SA", "BAT", "finisher", 15, 34],
  ["Tristan Stubbs", "SA", "BAT", "power", 10, 26],
  ["Reeza Hendricks", "SA", "BAT", "power", 10, 29],
  ["Devon Conway", "NZ", "BAT", "anchor", 15, 33],
  ["Kane Williamson", "NZ", "BAT", "anchor", 20, 35],
  ["Will Young", "NZ", "BAT", "anchor", 4, 27],
  ["Travis Head", "AUS", "BAT", "power", 15, 32],
  ["Tim David", "AUS", "BAT", "finisher", 15, 30],
  ["Harry Brook", "ENG", "BAT", "power", 20, 26],
  ["Pathum Nissanka", "SL", "BAT", "classicrota", 15, 27],
  ["Hazratullah Zazai", "AFG", "BAT", "anchor", 4, 28],
  ["Shimron Hetmyer", "WI", "BAT", "power", 15, 30],
  ["Rovman Powell", "WI", "BAT", "power", 10, 31],
  ["Towhid Hridoy", "BAN", "BAT", "anchor", 4, 27],
  ["Quinton de Kock", "SA", "WK", "classicrota", 10, 33],
  ["Heinrich Klaasen", "SA", "WK", "power", 20, 33],
  ["Josh Inglis", "AUS", "WK", "power", 10, 29],
  ["Jos Buttler", "ENG", "WK", "power", 20, 35],
  ["Phil Salt", "ENG", "WK", "power", 15, 30],
  ["Sam Billings", "ENG", "WK", "finisher", 10, 31],
  ["Kusal Mendis", "SL", "WK", "power", 15, 30],
  ["Rahmanullah Gurbaz", "AFG", "WK", "power", 15, 27],
  ["Ikram Alikhil", "AFG", "WK", "power", 4, 23],
  ["Sanju Samson", "IND", "WK", "power", 20, 31],
  ["Rishabh Pant", "IND", "WK", "power", 20, 29],
  ["KL Rahul", "IND", "WK", "anchor", 20, 33],
  ["Dhruv Jurel", "IND", "WK", "power", 8, 25],
  ["Abdul Samad", "IND", "WK", "anchor", 4, 26],
  ["Aarif Sheikh", "NEP", "WK", "power", 2, 22],
  // All-rounders
  ["Nitish Kumar Reddy", "IND", "ALL", "allrounderbat", 15, 24],
  ["Hardik Pandya", "IND", "ALL", "allrounderbat", 20, 32],
  ["Ravindra Jadeja", "IND", "ALL", "allrounderbowl", 15, 36],
  ["Axar Patel", "IND", "ALL", "allrounderbowl", 10, 31],
  ["Shivam Dube", "IND", "ALL", "allrounderbat", 15, 29],
  ["Washington Sundar", "IND", "ALL", "allrounderbat", 8, 26],
  ["Sam Curran", "ENG", "ALL", "allrounderbat", 20, 29],
  ["Ben Stokes", "ENG", "ALL", "allrounderbat", 20, 34],
  ["Moeen Ali", "ENG", "ALL", "allrounderbowl", 15, 38],
  ["Glenn Maxwell", "AUS", "ALL", "power", 20, 37],
  ["Cameron Green", "AUS", "ALL", "allrounderbat", 20, 29],
  ["Marcus Stoinis", "AUS", "ALL", "allrounderbat", 15, 36],
  ["Mitchell Marsh", "AUS", "ALL", "allrounderbowl", 10, 34],
  ["Jake Fraser-McGurk", "AUS", "ALL", "allrounderbat", 4, 24],
  ["Daryl Mitchell", "NZ", "ALL", "allrounderbat", 10, 32],
  ["Rachin Ravindra", "NZ", "ALL", "allrounderbowl", 10, 26],
  ["Michael Bracewell", "NZ", "ALL", "allrounderbowl", 10, 34],
  ["Wanindu Hasaranga", "SL", "ALL", "allrounderbowl", 20, 29],
  ["Dunith Wellalage", "SL", "ALL", "allrounderbowl", 8, 30],
  ["Chamika Karunaratne", "SL", "ALL", "allrounderbowl", 4, 25],
  ["Mohammad Nabi", "AFG", "ALL", "allrounderbowl", 10, 44],
  ["Gulbadin Naib", "AFG", "ALL", "allrounderbowl", 8, 38],
  ["Khushdil Shah", "AFG", "ALL", "allrounderbat", 8, 30],
  ["Andre Russell", "WI", "ALL", "allrounderbat", 15, 37],
  ["Jason Holder", "WI", "ALL", "allrounderbowl", 15, 35],
  ["Obed McCoy", "WI", "ALL", "allrounderbowl", 4, 25],
  ["Nikara Poisson", "WI", "ALL", "allrounderbat", 4, 28],
  ["Glenton Stuurman", "SA", "ALL", "allrounderbowl", 8, 32],
  ["Marco Jansen", "SA", "ALL", "allrounderbat", 20, 29],
  ["Shakib Al Hasan", "BAN", "ALL", "allrounderbowl", 10, 38],
  ["Dipendra Singh Airee", "NEP", "ALL", "allrounderbat", 2, 31],
  // Bowlers
  ["Rashid Khan", "AFG", "BWL", "legspin", 20, 27],
  ["Mujeeb Ur Rahman", "AFG", "BWL", "spin", 15, 25],
  ["Noor Ahmad", "AFG", "BWL", "spin", 8, 22],
  ["Fazalhaq Farooqi", "AFG", "BWL", "pacegoodlength", 10, 25],
  ["Nasum Ahmed", "AFG", "BWL", "spin", 8, 23],
  ["Sunil Narine", "WI", "BWL", "spin", 10, 38],
  ["Alzarri Joseph", "WI", "BWL", "pacegoodlength", 10, 32],
  ["Akeal Hosein", "WI", "BWL", "spin", 8, 29],
  ["Rooston Chase", "WI", "BWL", "pacegoodlength", 10, 28],
  ["Taskin Ahmed", "BAN", "BWL", "pacegoodlength", 8, 31],
  ["Mustafizur Rahman", "BAN", "BWL", "leftarmswing", 10, 30],
  ["Mehedi Hasan", "BAN", "BWL", "spin", 4, 29],
  ["Karan KC", "NEP", "BWL", "pacegoodlength", 2, 24],
  ["Sompal Kami", "NEP", "BWL", "pacegoodlength", 2, 29],
  ["Ravichandran Ashwin", "IND", "BWL", "offspin", 15, 39],
  ["Kuldeep Yadav", "IND", "BWL", "legspin", 15, 31],
  ["Yuzvendra Chahal", "IND", "BWL", "legspin", 15, 35],
  ["Varun Chakravarthy", "IND", "BWL", "spin", 10, 31],
  ["Mohammed Shami", "IND", "BWL", "pacegoodlength", 15, 35],
  ["Jasprit Bumrah", "IND", "BWL", "yorker", 20, 32],
  ["Harshal Patel", "IND", "BWL", "deathbowler", 15, 35],
  ["Deepak Chahar", "IND", "BWL", "pacegoodlength", 15, 35],
  ["Shardul Thakur", "IND", "BWL", "pacegoodlength", 10, 32],
  ["Mohit Sharma", "IND", "BWL", "deathbowler", 10, 31],
  ["Avesh Khan", "IND", "BWL", "pacegoodlength", 10, 28],
  ["Mukesh Kumar", "IND", "BWL", "deathbowler", 10, 29],
  ["T Natarajan", "IND", "BWL", "pacegoodlength", 10, 31],
  ["Navdeep Saini", "IND", "BWL", "deathbowler", 4, 23],
  ["Prasidh Krishna", "IND", "BWL", "pacegoodlength", 4, 27],
  ["Arshdeep Singh", "IND", "BWL", "leftarmswing", 10, 24],
  ["Trent Boult", "NZ", "BWL", "leftarmswing", 15, 36],
  ["Lockie Ferguson", "NZ", "BWL", "pacegoodlength", 15, 29],
  ["Matt Henry", "NZ", "BWL", "pacegoodlength", 15, 31],
  ["Ish Sodhi", "NZ", "BWL", "legspin", 10, 35],
  ["Zac Foulkes", "NZ", "BWL", "pacegoodlength", 8, 25],
  ["Pat Cummins", "AUS", "BWL", "pacegoodlength", 20, 32],
  ["Mitchell Starc", "AUS", "BWL", "leftarmswing", 20, 36],
  ["Josh Hazlewood", "AUS", "BWL", "pacegoodlength", 15, 35],
  ["Adam Zampa", "AUS", "BWL", "legspin", 15, 35],
  ["Nathan Ellis", "AUS", "BWL", "pacegoodlength", 10, 32],
  ["Mitchell Owen", "AUS", "BWL", "spin", 8, 28],
  ["Mark Wood", "ENG", "BWL", "deathbowler", 20, 34],
  ["Jofra Archer", "ENG", "BWL", "deathbowler", 15, 30],
  ["Reece Topley", "ENG", "BWL", "pacegoodlength", 10, 30],
  ["Matthew Potts", "ENG", "BWL", "pacegoodlength", 10, 30],
  ["Adil Rashid", "ENG", "BWL", "legspin", 15, 37],
  ["Kagiso Rabada", "SA", "BWL", "deathbowler", 20, 31],
  ["Anrich Nortje", "SA", "BWL", "deathbowler", 15, 32],
  ["Lungi Ngidi", "SA", "BWL", "pacegoodlength", 10, 33],
  ["Wayne Parnell", "SA", "BWL", "leftarmswing", 10, 32],
  ["Ottniel Bartman", "SA", "BWL", "leftarmswing", 8, 25],
  ["Paul van Meekeren", "SA", "BWL", "spin", 4, 25],
];

const REMOVE_2027 = new Set([
  "Karun Nair",
  "Tanush Kotian",
  "Nishant Sindhu",
  "Paul van Meekeren",
  "Obed McCoy",
  "Nikara Poisson",
  "Mehedi Hasan",
  "Ikram Alikhil",
  "Towhid Hridoy",
  "Sompal Kami",
  "Aarif Sheikh",
  "Dipendra Singh Airee",
  "Karan KC",
]);

const ADD_2027: Seed[] = [
  ["Vaibhav Suryavanshi", "IND", "BAT", "power", 15, 20],
  ["Ayush Mhatre", "IND", "BAT", "classicrota", 10, 23],
  ["Abhimanyu Easwaran", "IND", "BAT", "anchor", 10, 26],
  ["Devdutt Padikkal", "IND", "BAT", "anchor", 8, 27],
  ["Jitesh Sharma", "IND", "WK", "power", 8, 27],
  ["Shreyanka Patil", "IND", "BWL", "pacegoodlength", 10, 23],
  ["Aakash Madhwal", "IND", "BWL", "pacegoodlength", 8, 25],
  ["Kartik Sharma", "IND", "BWL", "legspin", 8, 23],
  ["Akashdeep Singh", "IND", "BWL", "deathbowler", 8, 24],
  ["Ricky Bhui", "IND", "BWL", "pacegoodlength", 4, 23],
  ["Khaleel Ahmed", "IND", "BWL", "pacegoodlength", 4, 26],
  ["Shahbaz Ahmad", "IND", "ALL", "allrounderbowl", 4, 24],
  ["Vaibhav Arora", "IND", "BWL", "leftarmswing", 4, 25],
];

const ADJUST_2027: Record<string, { base?: number; age?: number }> = {
  "Jasprit Bumrah": { base: 20, age: 33 },
  "Virat Kohli": { base: 20, age: 38 },
  "Rohit Sharma": { base: 20, age: 39 },
  "Shubman Gill": { base: 20, age: 25 },
  "Yashasvi Jaiswal": { base: 20, age: 24 },
  "Rishabh Pant": { base: 20, age: 30 },
  "Heinrich Klaasen": { base: 20, age: 34 },
  "Sai Sudharsan": { base: 20, age: 25 },
  "Abhishek Sharma": { base: 20, age: 26 },
  "Tim David": { base: 15, age: 31 },
  "Washington Sundar": { base: 10, age: 27 },
  "Daryl Mitchell": { base: 10, age: 33 },
  "Shivam Dube": { base: 15, age: 30 },
  "Varun Chakravarthy": { base: 15, age: 32 },
  "Arshdeep Singh": { base: 15, age: 25 },
  "Kuldeep Yadav": { base: 15, age: 32 },
  "Ravichandran Ashwin": { base: 15, age: 40 },
  "Ravindra Jadeja": { base: 15, age: 37 },
  "Axar Patel": { base: 10, age: 32 },
};

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Stable pseudo-random generator for attribute jitter. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo = 22, hi = 99) => Math.max(lo, Math.min(hi, Math.round(v)));

function battingStyleFor(role: Role, rng: () => number): string {
  if (role === "WK") return "Right-hand bat";
  return rng() < 0.18 ? "Left-hand bat" : "Right-hand bat";
}

function bowlingStyleFor(archetype: string, role: Role, rng: () => number): string {
  if (role === "BAT" || role === "WK") {
    return rng() < 0.4 ? "Right-arm medium" : "Right-arm off spin";
  }
  switch (archetype) {
    case "legspin":
      return "Right-arm leg spin";
    case "offspin":
      return "Right-arm off spin";
    case "spin":
      return rng() < 0.5 ? "Right-arm off spin" : "Left-arm wrist spin";
    case "leftarmswing":
      return "Left-arm fast-medium";
    case "deathbowler":
      return rng() < 0.35 ? "Left-arm fast" : "Right-arm fast";
    case "yorker":
      return "Right-arm fast";
    case "pacegoodlength":
      return rng() < 0.3 ? "Left-arm medium" : "Right-arm medium-fast";
    default:
      return "Right-arm medium";
  }
}

function generatePlayer(
  name: string,
  country: string,
  role: Role,
  archetype: string,
  basePrice: number,
  age: number,
): PlayerDef {
  const id = slugify(name);
  const rng = seeded(`ipl:${id}:${role}:${archetype}`);
  const preset = ARCHETYPES[archetype] ?? {};
  const attrs = { ...BASE, ...preset } as PlayerAttributes;

  for (const key of Object.keys(attrs) as (keyof PlayerAttributes)[]) {
    const spread = key === "fitness" ? 3 : key === "keeping" ? 4 : 6;
    attrs[key] = clamp(attrs[key] + (rng() * 2 - 1) * spread);
  }

  if (role === "BWL") {
    attrs.technique = clamp(attrs.technique * 0.7);
    attrs.power = clamp(attrs.power * 0.58);
    attrs.rotation = clamp(attrs.rotation * 0.68);
    attrs.composure = clamp(attrs.composure * 0.8);
    attrs.keeping = clamp(attrs.keeping * 0.5);
  } else if (role === "BAT" || role === "WK") {
    attrs.pace = clamp(attrs.pace * 0.55);
    attrs.spin = clamp(attrs.spin * 0.5);
    attrs.swing = clamp(attrs.swing * 0.55);
    attrs.seam = clamp(attrs.seam * 0.55);
    attrs.bounce = clamp(attrs.bounce * 0.55);
    attrs.variation = clamp(attrs.variation * 0.55);
    attrs.control = clamp(attrs.control * 0.6);
    attrs.yorker = clamp(attrs.yorker * 0.5);
    if (role === "WK") attrs.keeping = clamp(Math.max(attrs.keeping, 82));
  }

  const battingStyle = battingStyleFor(role, rng);
  const bowlingStyle = bowlingStyleFor(archetype, role, rng);
  const potential = clamp(58 + rng() * 36 + (age <= 23 ? 8 : age >= 34 ? -8 : 0), 50, 97);
  const form = Math.round(42 + rng() * 30);
  const fitness = Math.round(88 + rng() * 10);

  return {
    id,
    name,
    country,
    role,
    battingStyle,
    bowlingStyle,
    age,
    archetype,
    basePrice,
    baseCategory: basePrice >= 15 ? "premium" : "regular",
    attributes: attrs,
    potential,
    form,
    fitness,
  };
}

const poolCache: Partial<Record<SeasonYear, PlayerDef[]>> = {};

export function getPlayerPool(year: SeasonYear): PlayerDef[] {
  const cached = poolCache[year];
  if (cached) return cached;

  const seeds: Seed[] =
    year === 2026
      ? REGISTRY
      : [...REGISTRY.filter((s) => !REMOVE_2027.has(s[0])), ...ADD_2027];

  const players = seeds.map(([name, country, role, archetype, base, age26]) => {
    let basePrice = base;
    let age = age26 + (year === 2027 ? 1 : 0);
    if (year === 2027) {
      const adj = ADJUST_2027[name];
      if (adj?.base) basePrice = adj.base;
      if (adj?.age) age = adj.age;
    }
    return generatePlayer(name, country, role, archetype, basePrice, age);
  });

  const ids = new Set<string>();
  for (const p of players) {
    if (ids.has(p.id)) throw new Error(`Duplicate player id ${p.id}`);
    ids.add(p.id);
  }
  poolCache[year] = players;
  return players;
}

export const PLAYER_POOL_2026 = getPlayerPool(2026);
export const PLAYER_POOL_2027 = getPlayerPool(2027);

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

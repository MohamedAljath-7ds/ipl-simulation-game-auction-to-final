import { VENUES } from "./venues";
import { getPlayerPool, slugify } from "./playerData";
import type { FranchiseDef, SeasonDef, SeasonYear } from "./types";

interface FranchiseSeed {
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

const FRANCHISE_SEEDS: FranchiseSeed[] = [
  {
    id: "csk",
    name: "Chennai Super Kings",
    short: "CSK",
    city: "Chennai",
    venueId: "chepauk",
    color: "#F5C518",
    accent: "#0B5FA5",
    strategy: "squad-builder",
    shortlist: ["Ruturaj Gaikwad", "Ravindra Jadeja", "Daryl Mitchell", "Moeen Ali", "Deepak Chahar"],
  },
  {
    id: "mi",
    name: "Mumbai Indians",
    short: "MI",
    city: "Mumbai",
    venueId: "wankhede",
    color: "#1D4ED8",
    accent: "#F5C518",
    strategy: "balanced",
    shortlist: ["Rohit Sharma", "Jasprit Bumrah", "Hardik Pandya", "Tim David", "Trent Boult"],
  },
  {
    id: "rcb",
    name: "Royal Challengers Bengaluru",
    short: "RCB",
    city: "Bengaluru",
    venueId: "chinnaswamy",
    color: "#DC2626",
    accent: "#FBBF24",
    strategy: "aggressive",
    shortlist: ["Virat Kohli", "Suryakumar Yadav", "Kagiso Rabada", "Anrich Nortje", "Glenn Maxwell"],
  },
  {
    id: "kkr",
    name: "Kolkata Knight Riders",
    short: "KKR",
    city: "Kolkata",
    venueId: "eden",
    color: "#4C1D95",
    accent: "#FBBF24",
    strategy: "opportunist",
    shortlist: ["Sunil Narine", "Andre Russell", "Varun Chakravarthy", "Phil Salt", "Mitchell Starc"],
  },
  {
    id: "srh",
    name: "Sunrisers Hyderabad",
    short: "SRH",
    city: "Hyderabad",
    venueId: "rajiv",
    color: "#EA580C",
    accent: "#111827",
    strategy: "balanced",
    shortlist: ["Abhishek Sharma", "Heinrich Klaasen", "Pat Cummins", "Washington Sundar", "Lockie Ferguson"],
  },
  {
    id: "dc",
    name: "Delhi Capitals",
    short: "DC",
    city: "Delhi",
    venueId: "jaitley",
    color: "#1E3A8A",
    accent: "#EF4444",
    strategy: "frugal",
    shortlist: ["KL Rahul", "Axar Patel", "Kuldeep Yadav", "Mitchell Marsh", "Tristan Stubbs"],
  },
  {
    id: "gt",
    name: "Gujarat Titans",
    short: "GT",
    city: "Ahmedabad",
    venueId: "modi",
    color: "#1F2937",
    accent: "#D4AF37",
    strategy: "squad-builder",
    shortlist: ["Shubman Gill", "Rashid Khan", "Shivam Dube", "Sai Sudharsan", "Josh Hazlewood"],
  },
  {
    id: "lsg",
    name: "Lucknow Super Giants",
    short: "LSG",
    city: "Lucknow",
    venueId: "ekana",
    color: "#0284C7",
    accent: "#FBBF24",
    strategy: "opportunist",
    shortlist: ["Rishabh Pant", "Mohit Sharma", "Marcus Stoinis", "Kusal Mendis", "David Miller"],
  },
  {
    id: "pbks",
    name: "Punjab Kings",
    short: "PBKS",
    city: "Mohali",
    venueId: "pca",
    color: "#B91C1C",
    accent: "#CBD5E1",
    strategy: "aggressive",
    shortlist: ["Shreyas Iyer", "Sam Curran", "Arshdeep Singh", "Jos Buttler", "Nathan Ellis"],
  },
  {
    id: "rr",
    name: "Rajasthan Royals",
    short: "RR",
    city: "Jaipur",
    venueId: "sms",
    color: "#1E40AF",
    accent: "#DB2777",
    strategy: "balanced",
    shortlist: ["Sanju Samson", "Yashasvi Jaiswal", "Ravichandran Ashwin", "Jofra Archer", "Shimron Hetmyer"],
  },
];

const SHORTLISTS_2027: Record<string, string[]> = {
  csk: ["Ruturaj Gaikwad", "Ravindra Jadeja", "Daryl Mitchell", "Moeen Ali", "Deepak Chahar"],
  mi: ["Rohit Sharma", "Jasprit Bumrah", "Hardik Pandya", "Tim David", "Trent Boult"],
  rcb: ["Virat Kohli", "Suryakumar Yadav", "Kagiso Rabada", "Anrich Nortje", "Glenn Maxwell"],
  kkr: ["Sunil Narine", "Andre Russell", "Varun Chakravarthy", "Mitchell Starc", "Sam Billings"],
  srh: ["Abhishek Sharma", "Heinrich Klaasen", "Pat Cummins", "Washington Sundar", "Lockie Ferguson"],
  dc: ["KL Rahul", "Axar Patel", "Kuldeep Yadav", "Mitchell Marsh", "Tristan Stubbs"],
  gt: ["Shubman Gill", "Rashid Khan", "Shivam Dube", "Sai Sudharsan", "Marco Jansen"],
  lsg: ["Rishabh Pant", "Mohit Sharma", "Marcus Stoinis", "Kusal Mendis", "David Miller"],
  pbks: ["Shreyas Iyer", "Sam Curran", "Arshdeep Singh", "Jos Buttler", "Nathan Ellis"],
  rr: ["Sanju Samson", "Yashasvi Jaiswal", "Ravichandran Ashwin", "Jofra Archer", "Reeza Hendricks"],
};

const seasonCache: Partial<Record<SeasonYear, SeasonDef>> = {};

export function getSeason(year: SeasonYear): SeasonDef {
  const cached = seasonCache[year];
  if (cached) return cached;

  const basePrices = { premium: 2, regular: 0.45 };
  const pool = getPlayerPool(year).map((p) => ({
    ...p,
    basePrice: basePrices[p.baseCategory],
  }));
  const byName = new Map(pool.map((p) => [p.name, p]));

  const franchises: FranchiseDef[] = FRANCHISE_SEEDS.map((f) => {
    const names = year === 2027 ? SHORTLISTS_2027[f.id] : f.shortlist;
    const shortlist = names.map((n) => {
      const p = byName.get(n);
      if (!p) throw new Error(`Season ${year}: shortlist player "${n}" missing from pool`);
      return slugify(n);
    });
    return {
      id: f.id,
      name: f.name,
      short: f.short,
      city: f.city,
      venueId: f.venueId,
      color: f.color,
      accent: f.accent,
      shortlist,
      strategy: f.strategy,
    };
  });

  const season: SeasonDef = {
    year,
    name: `IPL ${year} — Franchise Simulator`,
    purse: 120,
    squadLimit: 12,
    minimumSquad: 12,
    retentionMax: 3,
    overseasLimit: 6,
    basePrices,
    mode: "fantasy",
    franchises,
    venues: VENUES,
    players: pool,
    rules: [
      "Purse: ₹120.00 Cr per franchise.",
      "Squad limit: 12 players (maximum); minimum squad: 12.",
      "Retentions: up to 3 players per franchise before the auction.",
      "Overseas cap: 6 overseas players per squad.",
      "Auction: 16-second lots, live bidding, server-validated purses.",
      "Base prices: ₹2.00 Cr premium / ₹45 L regular.",
      "Points: win 2; unresolved tie or no result 1 each; Super Over winner 2, loser 0.",
      "League: 9 rounds, 45 fixtures, 2 points per win, NRR tie-break.",
      "Playoffs: Qualifier 1, Eliminator, Qualifier 2, Final.",
      "Ties are decided by a Super Over unless a match is abandoned.",
    ],
    notice:
      "Game database notice: player ratings, form, venue history and this season's auction pool are simulated game values for balance. They are not official BCCI statistics. No real auction results are reproduced. The live auction and fantasy season are fully playable; verified historical auction replay is not included in this build.",
  };

  seasonCache[year] = season;
  return season;
}

export function getFranchise(season: SeasonDef, id: string): FranchiseDef {
  const f = season.franchises.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown franchise ${id}`);
  return f;
}

export function getVenue(season: SeasonDef, id: string) {
  const v = season.venues.find((x) => x.id === id);
  if (!v) throw new Error(`Unknown venue ${id}`);
  return v;
}

export const AI_STRATEGIES = [
  "aggressive",
  "balanced",
  "frugal",
  "opportunist",
  "squad-builder",
] as const;

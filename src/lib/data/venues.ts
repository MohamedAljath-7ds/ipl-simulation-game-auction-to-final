import type { VenueDef } from "./types";

/**
 * Venue profiles describe *typical* characteristics, not a fixed pitch label.
 * Every match applies a seeded variation to these values, so the same ground
 * can be batting-friendly in one fixture and spin-assisting in another.
 */
export const VENUES: VenueDef[] = [
  {
    id: "chepauk",
    name: "MA Chidambaram Stadium",
    city: "Chennai",
    surface: "Dry, low and turning",
    pitch: { bounce: 42, pace: 34, spin: 82, batting: 56, dew: 22 },
    boundaries: { straight: 68, square: 60 },
    notes:
      "Classic Chennai surface: rough patches, a low skid and early turn. Control and variation beat raw pace.",
  },
  {
    id: "wankhede",
    name: "Wankhede Stadium",
    city: "Mumbai",
    surface: "Hard, lively and batting-friendly",
    pitch: { bounce: 78, pace: 62, spin: 34, batting: 88, dew: 68 },
    boundaries: { straight: 72, square: 64 },
    notes:
      "True surface with good bounce. Power hitters love it; seam bowlers can exploit the carry. Dew often decides chases.",
  },
  {
    id: "chinnaswamy",
    name: "M. Chinnaswamy Stadium",
    city: "Bengaluru",
    surface: "High, true and quick",
    pitch: { bounce: 84, pace: 66, spin: 28, batting: 90, dew: 72 },
    boundaries: { straight: 70, square: 60 },
    notes:
      "A scoreboard ground. High bounce rewards stroke-makers, while fast bowlers with pace and seam get extra help.",
  },
  {
    id: "eden",
    name: "Eden Gardens",
    city: "Kolkata",
    surface: "Bouncy with early swing",
    pitch: { bounce: 70, pace: 58, spin: 44, batting: 74, dew: 55 },
    boundaries: { straight: 76, square: 70 },
    notes:
      "Big ground with a lively top surface. Swing and seam matter early; the outfield is quick under lights.",
  },
  {
    id: "rajiv",
    name: "Rajiv Gandhi International Stadium",
    city: "Hyderabad",
    surface: "Hard, high and batting-friendly",
    pitch: { bounce: 80, pace: 58, spin: 32, batting: 86, dew: 62 },
    boundaries: { straight: 74, square: 66 },
    notes:
      "Even bounce and a generous square boundary. Chase targets comfortably; death bowling is still decisive.",
  },
  {
    id: "jaitley",
    name: "Arun Jaitley Stadium",
    city: "Delhi",
    surface: "Dusty, low and spin-assisting",
    pitch: { bounce: 46, pace: 38, spin: 76, batting: 60, dew: 30 },
    boundaries: { straight: 66, square: 58 },
    notes:
      "Dry Delhi soil gives spin a platform. Small boundaries reward flat hitting but low bounce tests technique.",
  },
  {
    id: "modi",
    name: "Narendra Modi Stadium",
    city: "Ahmedabad",
    surface: "Spacious with honest bounce",
    pitch: { bounce: 66, pace: 50, spin: 46, batting: 72, dew: 38 },
    boundaries: { straight: 84, square: 78 },
    notes:
      "The largest boundary in the league. Rotational hitting and accurate line beat big hitting here.",
  },
  {
    id: "ekana",
    name: "Ekana Cricket Stadium",
    city: "Lucknow",
    surface: "Hard, even and batting-friendly",
    pitch: { bounce: 74, pace: 54, spin: 36, batting: 84, dew: 66 },
    boundaries: { straight: 72, square: 62 },
    notes:
      "A new, quick surface that favours aggressive batting. Dew is a real factor for day-night games.",
  },
  {
    id: "pca",
    name: "Punjab Cricket Association Stadium",
    city: "Mohali",
    surface: "Green, swing-friendly and bouncy",
    pitch: { bounce: 72, pace: 68, spin: 30, batting: 66, dew: 58 },
    boundaries: { straight: 74, square: 68 },
    notes:
      "Overcast mornings can bring out swing. The surface becomes batting-friendly later as dew rises.",
  },
  {
    id: "sms",
    name: "Sawai Mansingh Stadium",
    city: "Jaipur",
    surface: "Hard, flat and quick",
    pitch: { bounce: 68, pace: 48, spin: 42, batting: 82, dew: 40 },
    boundaries: { straight: 70, square: 62 },
    notes:
      "A straightforward batting surface with a true bounce. Chase pressure and death overs decide most games.",
  },
];

export const VENUE_BY_ID = Object.fromEntries(VENUES.map((v) => [v.id, v]));

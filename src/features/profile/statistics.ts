import type { Tables } from "@/integrations/supabase/types";

export type Score = Pick<
  Tables<"daily_throws">,
  "throw_date" | "total_score" | "league_id"
>;
export type StatsPeriod = 7 | 30 | "all";

export interface DayAverage {
  date: string;
  average: number;
}

export interface LeagueStats {
  totalDays: number;
  totalScore: number;
  threeDartAverage: number;
  bestDay: number;
  bestNine: number;
  bestThreeDartAverage: number;
  leaguesPlayed: number;
  currentStreak: number;
  longestStreak: number;
}

export interface UserStats {
  leagues: LeagueStats;
  days: DayAverage[];
}

const DAY = 86_400_000;

// throw_date is a league calendar date. Treat it as a day number, never as
// midnight in the browser's zone (which can be 23 or 25 hours from the next).
const dayNumber = (date: string) => Date.parse(date) / DAY;
const average = (score: number, entries: number) =>
  entries ? Math.round((score * 10) / (entries * 3)) / 10 : 0;

export function currentDay(timezone?: string | null, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: timezone || undefined,
    }).format(now);
  } catch {
    // Older accounts may contain a zone unsupported on this device.
    return new Intl.DateTimeFormat("sv-SE").format(now);
  }
}

export function calculateStats(
  scores: Score[],
  today: string,
  period: StatsPeriod = "all",
): UserStats {
  const byDay = new Map<string, { points: number; entries: number }>();
  const leagues = new Set<string>();
  const todayNumber = dayNumber(today);
  const firstDay = period === "all" ? -Infinity : todayNumber - period + 1;
  let totalScore = 0;
  let bestNine = 0;
  let entries = 0;

  // A player can register a separate nine-dart score in each league per day.
  // Weight the throwing average by entries, the streak and activity by dates.
  for (const {
    throw_date: date,
    total_score: score,
    league_id: league,
  } of scores) {
    if (score === null || dayNumber(date) < firstDay) continue;
    const day = byDay.get(date) ?? { points: 0, entries: 0 };
    day.points += score;
    day.entries += 1;
    byDay.set(date, day);
    leagues.add(league);
    totalScore += score;
    entries++;
    bestNine = Math.max(bestNine, score);
  }

  let previous = -Infinity;
  let streak = 0;
  let longestStreak = 0;
  let bestDay = 0;
  const days = Array.from(byDay.keys())
    .sort()
    .map((date) => {
      const day = byDay.get(date)!;
      const current = dayNumber(date);
      streak = current - previous === 1 ? streak + 1 : 1;
      longestStreak = Math.max(longestStreak, streak);
      previous = current;
      bestDay = Math.max(bestDay, day.points);
      return { date, average: average(day.points, day.entries) };
    });

  return {
    days,
    leagues: {
      totalDays: days.length,
      totalScore,
      threeDartAverage: average(totalScore, entries),
      bestDay,
      bestNine,
      bestThreeDartAverage: average(bestNine, 1),
      leaguesPlayed: leagues.size,
      // Leagues can be a calendar day ahead of the player's preferred zone.
      currentStreak: Math.abs(todayNumber - previous) <= 1 ? streak : 0,
      longestStreak,
    },
  };
}

import { describe, expect, it } from "vitest";
import {
  calculateStats,
  currentDay,
  type Score,
} from "@/features/profile/statistics";

const score = (
  throw_date: string,
  total_score: number | null,
  league_id = "home",
): Score => ({
  throw_date,
  total_score,
  league_id,
});

describe("league statistics", () => {
  it("counts entries for the three-dart average but distinct dates for days and streaks", () => {
    const stats = calculateStats(
      [
        score("2026-03-30", 123),
        score("2026-03-29", 150),
        score("2026-03-29", 180, "world"),
      ],
      "2026-03-30",
    );

    expect(stats.leagues).toEqual({
      totalDays: 2,
      totalScore: 453,
      threeDartAverage: 50.3,
      bestDay: 330,
      bestNine: 180,
      bestThreeDartAverage: 60,
      leaguesPlayed: 2,
      currentStreak: 2,
      longestStreak: 2,
    });
    expect(stats.days).toEqual([
      { date: "2026-03-29", average: 55 },
      { date: "2026-03-30", average: 41 },
    ]);
  });

  it("keeps a zero score but ignores a missing generated score", () => {
    const stats = calculateStats(
      [
        score("2026-01-03", null, "other"),
        score("2026-01-02", 0),
        score("2026-01-01", 181),
      ],
      "2026-01-03",
    );
    expect(stats.days).toHaveLength(2);
    expect(stats.leagues).toMatchObject({
      totalDays: 2,
      threeDartAverage: 30.2,
      bestThreeDartAverage: 60.3,
      leaguesPlayed: 1,
      currentStreak: 2,
    });
  });

  it("keeps yesterday's streak alive and preserves the longest run after a break", () => {
    const scores = [
      score("2024-02-28", 130),
      score("2024-02-29", 41),
      score("2024-03-01", 0),
      score("2024-03-03", 132),
      score("2024-03-04", 142),
    ];
    expect(calculateStats(scores, "2024-03-05").leagues).toMatchObject({
      currentStreak: 2,
      longestStreak: 3,
    });
    expect(calculateStats(scores, "2024-03-06").leagues).toMatchObject({
      currentStreak: 0,
      longestStreak: 3,
    });
  });

  it("includes the first and last day of a period and handles no play without a NaN", () => {
    const scores = [
      score("2026-12-24", 100),
      score("2026-12-25", 150),
      score("2026-12-31", 180),
    ];
    expect(calculateStats(scores, "2026-12-31", 7).leagues).toMatchObject({
      totalDays: 2,
      totalScore: 330,
    });
    expect(calculateStats(scores, "2026-12-31", 30).leagues).toMatchObject({
      totalDays: 3,
      totalScore: 430,
    });
    expect(calculateStats(scores, "2027-01-07", 7).leagues).toMatchObject({
      totalDays: 0,
      totalScore: 0,
      currentStreak: 0,
      longestStreak: 0,
      threeDartAverage: 0,
    });
  });

  it("uses the chosen timezone across midnight and tolerates a legacy zone", () => {
    const now = new Date("2026-12-31T23:30:00Z");
    expect(currentDay("Europe/Stockholm", now)).toBe("2027-01-01");
    expect(currentDay("America/New_York", now)).toBe("2026-12-31");
    expect(currentDay("unknown", now)).toBe(currentDay(null, now));
  });
});

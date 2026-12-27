import { describe, expect, it } from "vitest";
import {
  calculateStandings,
  leaguePeriod,
  midnight,
  parseInvite,
  type League,
  type Score,
} from "./model";

const league = {
  started_at: "2026-03-22T23:00:00Z",
  league_timezone: "Europe/Stockholm",
  total_rounds: 2,
  current_round: 1,
} as League;
const during = (iso: string) => leaguePeriod(league, new Date(iso));
const members = ["a", "b", "c"].map((user_id) => ({
  user_id,
  profiles: { display_name: user_id, country_code: null },
}));
const score = (
  user_id: string,
  throw_date: string,
  total_score: number,
): Score => ({
  user_id,
  throw_date,
  total_score,
  round_number: 1,
  video_url: null,
});

describe("league calendar", () => {
  it("uses the scheduled instant and local midnight across daylight saving", () => {
    expect(during("2026-03-22T22:59Z").status).toBe("scheduled");
    expect(during(league.started_at!).status).toBe("active");
    expect(during("2026-03-29T21:59Z").round).toBe(1);
    expect(during("2026-03-29T22:00Z").round).toBe(2);
    expect(midnight("2026-10-26", league.league_timezone!).toISOString()).toBe(
      "2026-10-25T23:00:00.000Z",
    );
  });
  it("preserves numbered weeks for legacy leagues without a start", () => {
    const period = leaguePeriod({
      ...league,
      started_at: null,
      current_round: 3,
    });
    expect(period.round).toBe(3);
    expect(period.roundOn("2025-01-01", 2)).toBe(2);
  });
  it("distinguishes zero from absent scores and records tied weeks", () => {
    const { standings, previous } = calculateStandings(
      members,
      [
        score("a", "2026-03-24", 100),
        score("b", "2026-03-23", 100),
        score("a", "2026-03-30", 0),
        score("c", "2026-03-30", 1),
      ],
      during("2026-03-30T12:00Z"),
      "?",
    );
    expect(standings.map((r) => [r.id, r.today])).toEqual([
      ["c", 1],
      ["a", 0],
      ["b", null],
    ]);
    expect(previous).toEqual([{ round: 1, winners: ["a", "b"], score: 100 }]);
  });
  it("ranks finished leagues by the whole season", () => {
    const period = during("2026-04-05T22:00Z");
    expect(period.status).toBe("finished");
    const result = calculateStandings(
      members,
      [score("a", "2026-03-24", 80), score("b", "2026-03-31", 10)],
      period,
      "?",
    );
    expect(result.standings[0].id).toBe("a");
    expect(result.previous[0].round).toBe(2);
  });
  it("reads legacy and current invitation formats without wildcard matching", () => {
    for (const input of [
      " abC123 ",
      "https://example.org/join/abC123",
      "https://example.org/#/join/abC123/",
    ]) {
      expect(parseInvite(input)).toBe("abC123");
    }
    for (const input of ["ab%de", "abc_d", "/other/12345"])
      expect(parseInvite(input)).toBeNull();
  });
});

import type { Tables } from "@/integrations/supabase/types";
import type { TFunction } from "i18next";
import { getCountryName } from "@/lib/countries";

export type League = Tables<"leagues"> & {
  profiles?: { timezone: string | null } | null;
};
export type Member = {
  user_id: string;
  profiles: { display_name: string; country_code: string | null } | null;
};
export type Score = Pick<
  Tables<"daily_throws">,
  "user_id" | "throw_date" | "round_number" | "total_score" | "video_url"
>;
export type Standing = {
  id: string;
  name: string;
  country: string | null;
  today: number | null;
  week: number;
  total: number;
  video: string | null;
};

const DAY = 86_400_000;
const clockFormatters = new Map<string, Intl.DateTimeFormat>();
const dayFormatters = new Map<string, Intl.DateTimeFormat>();
export function dayKey(zone: string, date = new Date()) {
  if (!dayFormatters.has(zone)) {
    dayFormatters.set(
      zone,
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }),
    );
  }
  return dayFormatters.get(zone)!.format(date);
}

export function timeZone(league: League) {
  const preferred =
    (!league.is_system && league.profiles?.timezone) ||
    league.league_timezone ||
    "Europe/Stockholm";
  try {
    dayKey(preferred);
    return preferred;
  } catch {
    return "Europe/Stockholm";
  }
}

// Construct local midnight using the offset at the target date, including daylight saving.
export function midnight(day: string, zone: string) {
  const target = Date.parse(day + "T00:00:00Z");
  let parts = clockFormatters.get(zone);
  if (!parts) {
    parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hourCycle: "h23",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    clockFormatters.set(zone, parts);
  }
  let stamp = target;
  for (let i = 0; i < 3; i++) {
    const local =
      dayKey(zone, new Date(stamp)) + "T" + parts.format(stamp) + "Z";
    const diff = target - Date.parse(local);
    if (!diff) break;
    stamp += diff;
  }
  return new Date(stamp);
}

export function leaguePeriod(league: League, now = new Date()) {
  const zone = timeZone(league);
  const today = dayKey(zone, now);
  const start = league.started_at ? new Date(league.started_at) : null;
  const startDay = start && dayKey(zone, start);
  const length = Math.max(1, league.total_rounds);
  const startStamp = startDay ? Date.parse(startDay) : null;
  const endDay = startDay
    ? new Date(startStamp + length * DAY * 7).toISOString().slice(0, 10)
    : null;
  const end = endDay && midnight(endDay, zone);
  const status =
    start && start > now
      ? "scheduled"
      : end && now >= end
        ? "finished"
        : "active";
  const roundOn = (date: string, fallback: number) => {
    if (startStamp === null) return fallback;
    // Some original leagues never advanced current_round. Group by league-local dates.
    const delta = Math.floor((Date.parse(date) - startStamp) / (DAY * 7));
    return Math.max(1, Math.min(delta + 1, length));
  };
  return {
    zone,
    today,
    start,
    end,
    status,
    round: roundOn(today, league.current_round),
    roundOn,
  };
}
export type Period = ReturnType<typeof leaguePeriod>;

export function leagueName(league: League, language: string, t: TFunction) {
  if (!league.is_system) return league.name;
  return league.system_scope === "global"
    ? t("league.globalLeagueTitle")
    : t("league.countryLeagueTitle", {
        country: getCountryName(league.country_code!, language),
      });
}

export function calculateStandings(
  members: Member[],
  scores: Score[],
  period: Period,
  unknown: string,
) {
  const rows = new Map<string, Standing>();
  for (const { user_id, profiles } of members) {
    rows.set(user_id, {
      id: user_id,
      name: profiles?.display_name || unknown,
      country: profiles?.country_code ?? null,
      today: null,
      week: 0,
      total: 0,
      video: null,
    });
  }
  const history = new Map<number, Map<string, number>>();
  for (const score of scores) {
    const row = rows.get(score.user_id);
    const value = score.total_score ?? 0;
    const round = period.roundOn(score.throw_date, score.round_number);
    if (row) {
      row.total += value;
      if (round === period.round) row.week += value;
      if (score.throw_date === period.today) {
        row.today = value;
        row.video = score.video_url;
      }
    }
    if (round < period.round || period.status === "finished") {
      if (!history.has(round)) history.set(round, new Map());
      const weekly = history.get(round)!;
      weekly.set(score.user_id, (weekly.get(score.user_id) ?? 0) + value);
    }
  }
  const previous = [...history.entries()]
    .map(([round, results]) => {
      let best = -1;
      let winners: string[] = [];
      for (const [id, score] of results) {
        if (score < best) continue;
        if (score > best) {
          best = score;
          winners = [];
        }
        winners.push(rows.get(id)?.name || unknown);
      }
      return { round, winners, score: best };
    })
    .sort((a, b) => b.round - a.round);
  const standings = [...rows.values()].sort(
    (a, b) =>
      (period.status === "finished" ? 0 : b.week - a.week) ||
      b.total - a.total ||
      a.name.localeCompare(b.name),
  );
  return { standings, previous };
}

export function parseInvite(input: string) {
  const match = input
    .trim()
    .match(/^(?:https?:\/\/[^/]+\/(?:#\/)?join\/)?([\da-z-]{4,64})\/?$/i);
  return match?.[1] || null;
}

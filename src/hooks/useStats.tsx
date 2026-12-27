import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  calculateStats,
  currentDay,
  type Score,
  type StatsPeriod,
} from "@/features/profile/statistics";

export type { LeagueStats, UserStats } from "@/features/profile/statistics";

const PAGE_SIZE = 1000;

async function fetchScores(
  userId: string,
  signal: AbortSignal,
): Promise<Score[]> {
  const scores: Score[] = [];
  // A date can occur in several leagues. The pair is unique for this player,
  // so range pagination remains deterministic even at a date boundary.
  for (;;) {
    const { data, error } = await supabase
      .from("daily_throws")
      .select("throw_date, total_score, league_id")
      .eq("user_id", userId)
      .order("throw_date")
      .order("league_id")
      .range(scores.length, scores.length + PAGE_SIZE - 1)
      .abortSignal(signal);

    if (error) throw error;
    scores.push(...data);
    if (data.length < PAGE_SIZE) return scores;
  }
}

export function useStats(userId?: string, period: StatsPeriod = "all") {
  const { user, profile } = useAuth();
  const targetId = userId || user?.id;
  const query = useQuery({
    // Supabase only returns scores visible to the viewer. Never share them
    // across accounts or persist another player's data in session storage.
    queryKey: ["stats", user?.id, targetId],
    queryFn: ({ signal }) => fetchScores(targetId, signal),
    enabled: Boolean(user && targetId),
    staleTime: 60_000,
    retry: 1,
  });

  const today = currentDay(profile?.timezone);
  const stats = useMemo(
    () => (query.data ? calculateStats(query.data, today, period) : null),
    [query.data, today, period],
  );

  return {
    stats,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

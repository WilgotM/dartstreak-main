import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { League, Score, Member } from "./model";

const PAGE = 1000;
const fields =
  "id,name,created_by,created_at,invite_code,current_round,total_rounds,started_at,round_start_day,camera_required,is_system,system_scope,season_key,country_code,league_timezone,profiles(timezone)";

export function useLeagues(userId: string) {
  return useQuery({
    queryKey: ["leagues", userId],
    queryFn: async ({ signal }): Promise<League[]> => {
      const { data, error } = await supabase
        .from("league_members")
        .select(`leagues(${fields})`)
        .eq("user_id", userId)
        .order("joined_at", { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      return data.map((member) => member.leagues).filter(Boolean);
    },
  });
}

export function useLeague(id: string, userId: string) {
  const client = useQueryClient();
  const listKey = ["leagues", userId];
  return useQuery({
    queryKey: ["league", userId, id],
    initialData: () =>
      client.getQueryData<League[]>(listKey)?.find((item) => item.id === id),
    initialDataUpdatedAt: () => {
      const list = client.getQueryState(listKey);
      return list?.isInvalidated ? 0 : list?.dataUpdatedAt;
    },
    enabled: !!id,
    queryFn: async ({ signal }): Promise<League> => {
      const { data, error } = await supabase
        .from("leagues")
        .select(fields)
        .eq("id", id)
        .abortSignal(signal)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

async function members(leagueId: string, signal: AbortSignal) {
  const result: Member[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("league_members")
      .select("user_id,profiles(display_name,country_code)")
      .eq("league_id", leagueId)
      .order("user_id")
      .range(result.length, result.length + PAGE - 1)
      .abortSignal(signal);
    if (error) throw error;
    result.push(...data);
    if (data.length < PAGE) return result;
  }
}
async function scores(leagueId: string, signal: AbortSignal) {
  const result: Score[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("daily_throws")
      .select("user_id,throw_date,round_number,total_score,video_url")
      .eq("league_id", leagueId)
      .order("throw_date")
      .order("user_id")
      .range(result.length, result.length + PAGE - 1)
      .abortSignal(signal);
    if (error) throw error;
    result.push(...data);
    if (data.length < PAGE) return result;
  }
}

export function useBoard(leagueId: string, userId: string) {
  return useQuery({
    queryKey: ["standings", userId, leagueId],
    queryFn: async ({ signal }) => {
      const [players, entries] = await Promise.all([
        members(leagueId, signal),
        scores(leagueId, signal),
      ]);
      return { players, entries };
    },
    staleTime: 15_000,
  });
}

export function useHistory(league: League, open: boolean) {
  return useQuery({
    queryKey: ["seasons", league.system_scope, league.country_code],
    enabled: open && league.is_system,
    queryFn: async ({ signal }) => {
      let query = supabase
        .from("leagues")
        .select("id,season_key,started_at")
        .eq("is_system", true)
        .eq("system_scope", league.system_scope!)
        .order("started_at", { ascending: false });
      if (league.country_code)
        query = query.eq("country_code", league.country_code);
      const { data, error } = await query.abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
}

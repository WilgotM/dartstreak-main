import { BoardFallback } from "@/features/scoring/BoardFallback";
import { useBoardState } from "@/features/scoring/useBoard";
import { local } from "@/lib/preferences";
import {
  lazy,
  Suspense,
  useTransition,
  useEffect,
  useMemo,
  useState,
} from "react";
import { preload } from "@/navigation";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, Settings2 } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import Pending from "@/components/Pending";
import { useAuth } from "@/hooks/useAuth";
import { getIntlLocale } from "@/i18n/languages";
import { supabase } from "@/integrations/supabase/client";
import {
  calculateStandings,
  dayKey,
  leagueName,
  leaguePeriod,
  midnight,
  type League as LeagueData,
} from "@/features/leagues/model";
import { useLeague, useBoard } from "@/features/leagues/queries";
import LeagueError from "@/features/leagues/LeagueError";
import Standings from "@/features/leagues/Standings";
import "@/styles/leagues.css";

const loadThrows = () => import("@/components/ThrowInput");
const ThrowInput = lazy(loadThrows);
const LeagueActions = lazy(() => import("@/features/leagues/LeagueActions"));

export default function League() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t } = useTranslation();
  const league = useLeague(id!, user!.id);
  const board = useBoard(id!, user!.id);
  if (!league.data && league.isError)
    return (
      <LeagueError
        message={t("league.couldNotFindLeague")}
        retry={() => league.refetch()}
      />
    );
  if (!board.data && board.isError)
    return (
      <LeagueError
        message={t("titan.loadMembers")}
        retry={() => board.refetch()}
      />
    );
  if (!league.data || !board.data)
    return (
      <AppLayout>
        <Pending />
      </AppLayout>
    );
  return (
    <LeagueView
      key={id}
      league={league.data}
      board={board.data}
      userId={user!.id}
    />
  );
}

interface LeagueViewProps {
  userId: string;
  league: LeagueData;
  board: NonNullable<ReturnType<typeof useBoard>["data"]>;
}

function LeagueView({ userId, league, board }: LeagueViewProps) {
  const { t, i18n } = useTranslation();
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (state?.created) navigate(pathname, { replace: true, state: null });
  }, [state, navigate, pathname]);
  const scoring = useBoardState();
  const automatic = scoring.mode === "board" && !scoring.manual;
  const boardReady = automatic && scoring.status === "ready" && !scoring.darts.length;
  const [starting, startTransition] = useTransition();
  const [detail, setDetail] = useState(!!state?.created);
  const [attempt, setAttempt] = useState<{
    day: string;
    round: number;
    camera: boolean;
    boardOnly: boolean;
  }>();
  const [now, setNow] = useState(() => new Date());
  const client = useQueryClient();
  const period = useMemo(() => leaguePeriod(league, now), [league, now]);
  const { standings, previous } = useMemo(
    () =>
      calculateStandings(
        board.players,
        board.entries,
        period,
        t("common.unknown"),
      ),
    [board, period, t],
  );
  const player = standings.find((row) => row.id === userId);
  const member = Boolean(player);
  const language = getIntlLocale(i18n.language);
  const name = leagueName(league, language, t);
  const finished = period.status === "finished";
  const owner = !league.is_system && userId === league.created_by;
  const formatDay = (date: Date) =>
    new Intl.DateTimeFormat(language, {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: period.zone,
    }).format(date);

  useEffect(() => {
    const tomorrow = new Date(Date.parse(period.today) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const boundary =
      period.status === "scheduled"
        ? period.start!
        : midnight(tomorrow, period.zone);
    const timer = window.setTimeout(
      () => {
        setNow(new Date());
        void client.invalidateQueries({
          queryKey: ["standings", userId, league.id],
        });
        void client.invalidateQueries({ queryKey: ["leagues", userId] });
      },
      Math.min(
        86_400_000,
        Math.max(100, boundary.getTime() - Date.now() + 100),
      ),
    );
    const visible = () => {
      if (!document.hidden) setNow(new Date());
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [period, client, league.id, userId]);

  useEffect(() => {
    if (!league.is_system && member && !finished) {
      local.set("dartstreak:lastLeague:" + userId, league.id);
    }
  }, [league.id, league.is_system, userId, member, finished]);

  const submit = async (values: number[], video?: string) => {
    if (!attempt || values.length !== 9 || (attempt.camera && !video))
      throw new Error("Incomplete round");
    if (dayKey(period.zone) !== attempt.day || finished) {
      setAttempt(undefined);
      setNow(new Date());
      toast.error(t("titan.newDay"));
      return;
    }
    const { error } = await supabase.from("daily_throws").insert({
      league_id: league.id,
      user_id: userId,
      throw_date: attempt.day,
      round_number: attempt.round,
      throw_1: values[0],
      throw_2: values[1],
      throw_3: values[2],
      throw_4: values[3],
      throw_5: values[4],
      throw_6: values[5],
      throw_7: values[6],
      throw_8: values[7],
      throw_9: values[8],
      video_url: video || null,
    });
    if (error && error.code !== "23505") throw error;
    if (error) toast.error(t("league.alreadyRegisteredToday"));
    else {
      const score = {
        user_id: userId,
        throw_date: attempt.day,
        round_number: attempt.round,
        total_score: values.reduce((sum, v) => sum + v, 0),
        video_url: video || null,
      };
      client.setQueryData<LeagueViewProps["board"]>(
        ["standings", userId, league.id],
        (current) => {
          if (
            !current ||
            current.entries.some(
              (e) => e.user_id === userId && e.throw_date === attempt.day,
            )
          )
            return current;
          return { ...current, entries: [...current.entries, score] };
        },
      );
    }
    void client.invalidateQueries({ queryKey: ["stats", userId] });
    void client.invalidateQueries({
      queryKey: ["standings", userId, league.id],
    });
    setAttempt(undefined);
  };

  if (attempt)
    return (
      <ThrowInput
        leagueId={league.id}
        userId={userId}
        cameraRequired={attempt.camera}
        boardOnly={attempt.boardOnly}
        throwDate={attempt.day}
        onComplete={submit}
        onCancel={() => setAttempt(undefined)}
      />
    );

  const week = league.is_system
    ? league.season_key
    : t("titan.weeks", { week: period.round, count: league.total_rounds });
  if (!player && !league.is_system && !owner)
    return <LeagueError message={t("titan.noAccess")} />;
  return (
    <AppLayout>
      <div className="league-view page-width">
        <section className="league-hero">
          <img
            className="steel-darts"
            alt=""
            width="310"
            height="300"
            src="/steel.svg"
          />
          <div className="league-copy">
            {finished ? (
              <>
                <p>{t("league.finished")}</p>
                <h1>{standings[0]?.name || name}</h1>
                {standings.length > 0 && (
                  <p>
                    {t("league.winner")} · {standings[0].total} p
                  </p>
                )}
                {owner && (
                  <Link className="pill" to={"/leagues/restart/" + league.id}>
                    {t("league.startNewSeason")}
                  </Link>
                )}
              </>
            ) : period.status === "scheduled" ? (
              <>
                <p>{t("dashboard.starts")}</p>
                <h1>{formatDay(period.start!)}</h1>
                {owner && (
                  <button className="pill" onClick={() => setDetail(true)}>
                    {t("titan.invite")}
                  </button>
                )}
              </>
            ) : (
              <>
                <p>{formatDay(now)}</p>
                {player?.today != null ? (
                  <div className="score-reveal">
                    <h1>
                      {player.today}
                      <span> p</span>
                    </h1>
                    <p>{t("titan.todayScore")}</p>
                  </div>
                ) : (
                  <>
                    <h1>{t("titan.today")}</h1>
                    {player && <BoardFallback preflight />}
                    {player && boardReady && <p>{t("daily.autodarts")}</p>}
                    {player ? (
                      <button
                        className="pill"
                        disabled={
                          starting ||
                          (automatic && !boardReady)
                        }
                        onPointerEnter={() => preload(loadThrows)}
                        onFocus={() => preload(loadThrows)}
                        onClick={() =>
                          startTransition(() =>
                            setAttempt({
                              day: period.today,
                              round: period.round,
                              camera: league.camera_required !== false && !boardReady,
                              boardOnly: league.camera_required !== false && boardReady,
                            }),
                          )
                        }
                      >
                        {t("titan.start")}
                      </button>
                    ) : (
                      <p>{t("titan.noAccess")}</p>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </section>
        <section className="league-board">
          <div className="board-heading">
            <h2>
              <Link to="/leagues" title={t("titan.menu")}>
                <span>{name}</span>
                <ChevronDown size={18} />
              </Link>
            </h2>
            <button
              onClick={() => setDetail(true)}
              aria-label={t("titan.info")}
            >
              {week} <Settings2 size={16} />
            </button>
          </div>
          <Standings
            rows={standings}
            userId={userId}
            finished={finished}
            global={league.system_scope === "global"}
          />
          {previous.length > 0 && (
            <details className="previous">
              <summary>
                {t("league.previousRounds")} <ChevronDown size={17} />
              </summary>
              {previous.map((result) => (
                <div key={result.round} className="past-week">
                  <span>{t("league.weekLabel", { week: result.round })}</span>
                  <span>{result.winners.join(", ")}</span>
                  <b>{result.score}</b>
                </div>
              ))}
            </details>
          )}
        </section>
      </div>
      {detail && (
        <Suspense fallback={null}>
          <LeagueActions
            league={league}
            userId={userId}
            period={period}
            open
            onClose={() => setDetail(false)}
          />
        </Suspense>
      )}
    </AppLayout>
  );
}

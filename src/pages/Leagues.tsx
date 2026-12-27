import { local } from "@/lib/preferences";
import { preload } from "@/navigation";
import { Link, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight, Plus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import Pending from "@/components/Pending";
import { leagueName, leaguePeriod } from "@/features/leagues/model";
import { useLeagues } from "@/features/leagues/queries";
import { LeagueMessage } from "@/features/leagues/LeagueError";
import { getIntlLocale } from "@/i18n/languages";
import "@/styles/leagues.css";

const loadLeague = () => import("@/pages/League");

export default function Leagues({ home = false }: { home?: boolean }) {
  const { user } = useAuth();
  const query = useLeagues(user!.id);
  const { t, i18n } = useTranslation();
  if (!query.data && query.isError)
    return <LeagueMessage retry={() => query.refetch()} />;
  if (!query.data) return <Pending />;
  const leagues = query.data.map((league) => ({
    league,
    period: leaguePeriod(league),
  }));
  const personal = leagues.filter(
    ({ league, period }) => !league.is_system && period.status !== "finished",
  );
  const weekly = leagues.filter(
    ({ league, period }) => league.is_system && period.status === "active",
  );
  const finished = leagues.filter(
    ({ league, period }) => !league.is_system && period.status === "finished",
  );
  if (home) {
    const last = local.get("dartstreak:lastLeague:" + user!.id);
    const active = personal.filter(({ period }) => period.status === "active");
    const current =
      active.find(({ league }) => league.id === last) || active[0];
    if (current)
      return <Navigate to={"/league/" + current.league.id} replace />;
  }

  return (
    <div className="leagues-page page-width">
      <section>
        <h1 className="page-title">{t("dashboard.yourLeagues")}</h1>
        <div className="league-tools">
          <Link className="pill" to="/leagues/create">
            <Plus size={18} />
            {t("dashboard.createLeague")}
          </Link>
          <Link className="ghost-pill" to="/leagues/join">
            {t("dashboard.join")}
          </Link>
        </div>
      </section>
      <div className="league-groups">
        {!personal.length && (
          <p className="subtle">{t("dashboard.createLeagueDesc")}</p>
        )}
        {[
          { title: t("titan.friends"), items: personal },
          { title: t("titan.weekly"), items: weekly },
          { title: t("titan.finished"), items: finished },
        ].map(
          ({ title, items }) =>
            items.length > 0 && (
              <section key={title}>
                <h2>{title}</h2>
                {items.map(({ league, period }) => {
                  const locale = getIntlLocale(i18n.language);
                  const date =
                    period.start &&
                    new Intl.DateTimeFormat(locale, {
                      dateStyle: "medium",
                      timeZone: period.zone,
                    }).format(period.start);
                  const info = league.is_system
                    ? league.season_key
                    : period.status === "scheduled"
                      ? t("dashboard.starts") + " " + date
                      : period.status === "finished"
                        ? date
                        : t("titan.weeks", {
                            week: period.round,
                            count: league.total_rounds,
                          });
                  return (
                    <Link
                      key={league.id}
                      className="league-line"
                      onPointerEnter={() => preload(loadLeague)}
                      onFocus={() => preload(loadLeague)}
                      to={"/league/" + league.id}
                    >
                      <span>
                        {leagueName(league, locale, t)}
                        <small>{info}</small>
                      </span>
                      <ChevronRight size={20} />
                    </Link>
                  );
                })}
              </section>
            ),
        )}
      </div>
    </div>
  );
}

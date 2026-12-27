import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useStats, type LeagueStats } from "@/hooks/useStats";
import { getIntlLocale } from "@/i18n/languages";
import ScoreTrend from "@/features/profile/ScoreTrend";
import EmptyScores from "@/features/profile/EmptyScores";
import type { StatsPeriod } from "@/features/profile/statistics";
import "@/features/profile/stats.css";

function Summary({ stats }: { stats: LeagueStats }) {
  const { t, i18n } = useTranslation();
  const locale = getIntlLocale(i18n.resolvedLanguage || i18n.language);
  const number = new Intl.NumberFormat(locale);
  const duration = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  });
  const rows = [
    [t("account.bestNine"), number.format(stats.bestNine)],
    [
      t("stats.bestThreeDartAvg"),
      stats.bestThreeDartAverage.toLocaleString(locale, {
        minimumFractionDigits: 1,
      }),
    ],
    [t("stats.bestDay"), number.format(stats.bestDay)],
    [
      t("stats.avgPerDay"),
      number.format(Math.round(stats.totalScore / stats.totalDays)),
    ],
    [t("stats.leaguesPlayed"), number.format(stats.leaguesPlayed)],
    [t("stats.currentStreak"), duration.format(stats.currentStreak)],
    [t("stats.longestStreak"), duration.format(stats.longestStreak)],
  ];

  return (
    <dl className="score-summary">
      <div className="score-total">
        <dt>{t("stats.totalPoints")}</dt>
        <dd>{number.format(stats.totalScore)}</dd>
      </div>
      <div className="score-total">
        <dt>{t("stats.daysPlayed")}</dt>
        <dd>{number.format(stats.totalDays)}</dd>
      </div>
      {rows.map(([label, value]) => (
        <div key={label} className="score-summary-row">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface StatsDisplayProps {
  userId?: string;
  member?: boolean;
}

export function StatsDisplay({ userId, member = false }: StatsDisplayProps) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<StatsPeriod>("all");
  const { stats, loading, error, refetch } = useStats(userId, period);
  const Heading = member ? "h2" : "h1";
  const periods = [
    [7, t("account.last7")],
    [30, t("account.last30")],
    ["all", t("account.allTime")],
  ] as const;
  const empty = stats && !stats.days.length && period === "all";

  return (
    <section className="score-report">
      <header className="score-header">
        <div>
          <Heading className="page-title">{t("stats.statistics")}</Heading>
          <p className="subtle">
            {member ? t("account.sharedLeagues") : t("account.leagueScores")}
          </p>
        </div>
        {stats && !empty && (
          <div
            className="score-period"
            role="group"
            aria-label={t("account.period")}
          >
            {periods.map(([value, label]) => (
              <button
                type="button"
                key={value}
                aria-pressed={period === value}
                onClick={() => setPeriod(value)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>
      {loading && (
        <div
          role="status"
          aria-label={t("common.loading")}
          className="score-skeleton"
        >
          <span />
          <span />
          <span />
        </div>
      )}
      {error && (
        <div role="alert" className="score-error">
          <p>{t("account.loadError")}</p>
          <button
            type="button"
            className="text-action"
            onClick={() => void refetch()}
          >
            {t("account.retry")}
          </button>
        </div>
      )}
      {empty && <EmptyScores member={member} />}
      {stats &&
        !empty &&
        (stats.days.length > 0 ? (
          <div className="score-data" key={period}>
            <ScoreTrend
              days={stats.days}
              average={stats.leagues.threeDartAverage}
            />
            <Summary stats={stats.leagues} />
          </div>
        ) : (
          <div className="score-empty" role="status">
            <h2>{t("account.noPeriodScores")}</h2>
            <button
              type="button"
              className="ghost-pill"
              onClick={() => setPeriod("all")}
            >
              {t("account.allTime")}
            </button>
          </div>
        ))}
    </section>
  );
}

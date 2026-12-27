import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getIntlLocale } from "@/i18n/languages";
import type { DayAverage } from "@/features/profile/statistics";

interface ScoreTrendProps {
  days: DayAverage[];
  average: number;
}

function plotDays(days: DayAverage[]) {
  let low = 180;
  let high = 0;
  for (const { average } of days) {
    low = Math.min(low, average);
    high = Math.max(high, average);
  }
  const ceiling = Math.min(180, Math.ceil((high + 2) / 5) * 5);
  const floor = Math.max(0, Math.floor((low - 2) / 5) * 5);
  const points = days.map(({ average }, index) => ({
    x: days.length === 1 ? 50 : (index * 100) / (days.length - 1),
    y: ((ceiling - average) * 100) / (ceiling - floor),
  }));
  return {
    ceiling,
    floor,
    points,
    line: points.map(({ x, y }) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" "),
  };
}

export default function ScoreTrend({ days, average }: ScoreTrendProps) {
  const { t, i18n } = useTranslation();
  const locale = getIntlLocale(i18n.resolvedLanguage || i18n.language);
  const [selected, setSelected] = useState<number>();
  const { ceiling, floor, points, line } = useMemo(
    () => plotDays(days),
    [days],
  );
  const last = days.length - 1;
  const index = Math.min(selected ?? last, last);
  const day = days[index];
  const marker = points[index];
  const number = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [locale],
  );
  const date = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [locale],
  );
  const label = date.format(new Date(day.date));

  return (
    <figure className="score-trend">
      <figcaption>{t("stats.threeDartAvg")}</figcaption>
      <div className="score-trend-heading">
        <strong>{number.format(average)}</strong>
        <div className="score-readout" aria-hidden={last > 0}>
          <time dateTime={day.date}>{label}</time>
          <span>{number.format(day.average)}</span>
        </div>
      </div>
      <div className="score-plot">
        <div className="score-plot-grid" aria-hidden="true">
          <span>{ceiling}</span>
          <span />
          <span>{floor}</span>
        </div>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline points={line} vectorEffect="non-scaling-stroke" />
        </svg>
        <div
          className="score-marker"
          aria-hidden="true"
          style={{ left: marker.x + "%" }}
        >
          <span style={{ top: marker.y + "%" }} />
        </div>
        {last > 0 && (
          <input
            type="range"
            min={0}
            max={last}
            step={1}
            value={index}
            aria-label={t("account.dailyAverage")}
            aria-valuetext={`${label}, ${number.format(day.average)}`}
            onChange={(event) => setSelected(event.currentTarget.valueAsNumber)}
          />
        )}
      </div>
      <div className="score-axis" aria-hidden="true">
        {last > 0 && <span>{date.format(new Date(days[0].date))}</span>}
        <span>{date.format(new Date(days[last].date))}</span>
      </div>
    </figure>
  );
}

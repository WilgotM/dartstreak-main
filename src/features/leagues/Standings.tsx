import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Video } from "lucide-react";
import { getIntlLocale } from "@/i18n/languages";
import CountryFlagBadge from "@/components/CountryFlagBadge";
import type { Standing } from "./model";

const VideoDialog = lazy(() =>
  import("@/components/VideoDialog").then(({ VideoDialog }) => ({
    default: VideoDialog,
  })),
);

export default function Standings({
  rows,
  userId,
  finished,
  global,
}: {
  rows: Standing[];
  userId: string;
  finished: boolean;
  global: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [preview, setPreview] = useState<Standing>();
  const [limit, setLimit] = useState(50);
  const format = new Intl.NumberFormat(getIntlLocale(i18n.language));
  return (
    <>
      <table className="standings" aria-label={t("league.standings")}>
        <thead>
          <tr>
            <th aria-label="#"></th>
            <th>{t("league.player")}</th>
            <th>{t("league.today")}</th>
            <th>{t("league.week")}</th>
            <th>{t("league.total")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map((row, i) => (
            <tr
              key={row.id}
              className={row.id === userId ? "is-self" : undefined}
            >
              <td>{i + 1}</td>
              <td>
                <div className="league-player">
                  {global && <CountryFlagBadge countryCode={row.country} />}
                  <Link
                    to={row.id === userId ? "/profile" : "/profile/" + row.id}
                    title={row.name}
                  >
                    {row.name}
                  </Link>
                  {row.id === userId && <small>{t("league.you")}</small>}
                  {row.video && !finished && (
                    <button
                      aria-label={t("titan.watch", { name: row.name })}
                      onClick={() => setPreview(row)}
                    >
                      <Video size={16} />
                    </button>
                  )}
                </div>
              </td>
              <td>{row.today === null ? "–" : row.today}</td>
              <td className={finished ? undefined : "lead-score"}>
                {format.format(row.week)}
              </td>
              <td className={finished ? "lead-score" : undefined}>
                {format.format(row.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {limit < rows.length && (
        <button
          className="text-action"
          onClick={() => setLimit((prev) => prev + 50)}
        >
          {t("titan.more")}
        </button>
      )}
      {preview && (
        <Suspense fallback={null}>
          <VideoDialog
            videoUrl={preview.video}
            playerName={preview.name}
            playerCountryCode={preview.country}
            throwDate={t("league.today")}
            isOpen
            onClose={() => setPreview(undefined)}
          />
        </Suspense>
      )}
    </>
  );
}

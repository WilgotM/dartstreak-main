import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

function SectorDetail() {
  // A close-up of the double and treble rings around the 20 segment.
  return (
    <svg
      className="score-board-detail"
      viewBox="-145 -210 290 174"
      fill="none"
      aria-hidden="true"
    >
      {[160, 150, 100, 90].map((r) => (
        <circle key={r} r={r} stroke="currentColor" />
      ))}
      {[-45, -27, -9, 9, 27, 45].map((angle) => (
        <path
          key={angle}
          d="M0 -160V-20"
          transform={`rotate(${angle})`}
          stroke="currentColor"
        />
      ))}
      <path
        d="M-15.64 -98.77A100 100 0 0 1 15.64 -98.77L14.08 -88.89A90 90 0 0 0 -14.08 -88.89Z"
        fill="var(--mint)"
      />
      {["12", "5", "20", "1", "18"].map((n, i) => (
        <text
          key={n}
          y="-175"
          textAnchor="middle"
          fill="var(--muted-ink)"
          transform={`rotate(${i * 18 - 36})`}
        >
          {n}
        </text>
      ))}
    </svg>
  );
}

export default function EmptyScores({ member }: { member: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="score-empty">
      <SectorDetail />
      <h2>{member ? t("account.noSharedScores") : t("account.noScores")}</h2>
      {!member && (
        <>
          <p className="subtle">{t("account.noScoresHint")}</p>
          <Link className="pill" to="/leagues">
            {t("nav.leagues")}
            <ArrowUpRight aria-hidden size={18} />
          </Link>
        </>
      )}
    </div>
  );
}

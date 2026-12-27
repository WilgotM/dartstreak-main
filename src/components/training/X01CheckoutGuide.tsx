import { useTranslation } from "react-i18next";
import { ChevronRight, Target } from "lucide-react";
import { getX01Checkout, type X01Match } from "@/lib/x01Match";

export default function X01CheckoutGuide({ match }: { match: X01Match }) {
  const { t } = useTranslation();
  const side = match.players.human;
  const dartsLeft = 3 - match.darts.length;
  if (!side.opened) {
    const entries = {
      straight: t("x01.entry.straight"),
      double: t("x01.entry.double"),
      master: t("x01.entry.master"),
    };
    return (
      <div className="x01-guide" data-state="entry">
        <Target size={17} aria-hidden="true" />
        {t("x01.entryNeeded", { rule: entries[match.settings.inRule] })}
      </div>
    );
  }
  const route = getX01Checkout(
    side.remaining,
    dartsLeft,
    match.settings.outRule,
  );
  if (!route) {
    return (
      <div className="x01-guide" data-state="empty">
        <span>{t("x01.noCheckout")}</span>
        <span>
          {dartsLeft === 1
            ? t("xgame.oneDartLeft")
            : t("x01.dartsLeft", { count: dartsLeft })}
        </span>
      </div>
    );
  }
  return (
    <div className="x01-guide" data-state="ready" aria-live="polite">
      <div>
        <span>
          <Target size={16} aria-hidden="true" />
          {t("x01.checkout")}
        </span>
        <strong>{side.remaining}</strong>
      </div>
      <ol aria-label={t("x01.checkout")}>
        {route.map((dart, index) => (
          <li key={index}>
            {index > 0 && <ChevronRight size={14} aria-hidden="true" />}
            <div>
              <strong>
                {dart.label === "BULL" ? t("x01.bull") : dart.label}
              </strong>
              <small>{dart.score}</small>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

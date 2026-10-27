import { useTranslation } from "react-i18next";
import { Target } from "lucide-react";
import { getX01Checkout, type X01Dart, type X01Match } from "@/lib/x01Match";

const dartLabel = (dart: X01Dart, bull: string) => dart.label === "BULL" ? bull : dart.label;

export default function X01CheckoutGuide({ match }: { match: X01Match }) {
  const { t } = useTranslation();
  const side = match.players.human;
  const dartsLeft = 3 - match.darts.length;
  const entryLabels = { straight: t("x01.entry.straight"), double: t("x01.entry.double"), master: t("x01.entry.master") };
  if (!side.opened) return <div className="x01-checkout-guide" data-state="entry">
    <span className="x01-checkout-label"><Target aria-hidden="true" />{t("x01.entryNeeded", { rule: entryLabels[match.settings.inRule] })}</span>
  </div>;
  const route = getX01Checkout(side.remaining, dartsLeft, match.settings.outRule);
  if (!route) return <div className="x01-checkout-guide" data-state="empty">
    <span className="x01-checkout-label">{t("x01.noCheckout")}</span>
    <span className="x01-checkout-darts" aria-label={t("x01.dartsLeft", { count: dartsLeft })}>
      <span className="x01-checkout-pips" aria-hidden="true">{[0, 1, 2].map(index => <i key={index} data-live={index < dartsLeft ? "true" : undefined} />)}</span>
      {t("x01.dartsLeft", { count: dartsLeft })}
    </span>
  </div>;
  return <div className="x01-checkout-guide" data-state="ready">
    <div className="x01-checkout-head">
      <span className="x01-checkout-label"><Target aria-hidden="true" />{t("x01.checkout")}</span>
      <span className="x01-checkout-remaining">{side.remaining}</span>
    </div>
    <ol className="x01-checkout-route" aria-label={`${t("x01.checkout")}: ${route.map(dart => dartLabel(dart, t("x01.bull"))).join(", ")}`}>
      {route.map((dart, index) => <li key={`${dart.label}-${index}`} data-kind={dart.kind}>
        <strong>{dartLabel(dart, t("x01.bull"))}</strong><small>{dart.score}</small>
      </li>)}
    </ol>
  </div>;
}

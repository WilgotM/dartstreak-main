import { useTranslation } from "react-i18next";
import X01CheckoutGuide from "@/components/training/X01CheckoutGuide";
import { x01Average, type X01Match } from "@/lib/x01Match";

function Visit({ match }: { match: X01Match }) {
  const { t } = useTranslation();
  const human = match.current === "human";
  const status = match.bust
    ? t("x01.bust")
    : human
      ? t("x01.yourTurn")
      : match.phase === "visitEnd"
        ? t("trainingDartbot.lastThrow")
        : t("x01.botTurn");
  return (
    <div className="x01-live-visit" role="status" aria-atomic="true">
      <span>{status}</span>
      <ol aria-label={t("x01.visitScore")}>
        {[0, 1, 2].map((index) => {
          const dart = match.darts[index];
          const label =
            dart?.label === "BULL"
              ? t("x01.bull")
              : dart?.score === 0
                ? t("trainingDartbot.miss")
                : dart?.label;
          return (
            <li key={index} data-hit={!!dart}>
              <span className="sr-only">
                {t("trainingDartbot.dart", { index: index + 1 })}{" "}
              </span>
              {label ?? "–"}
            </li>
          );
        })}
      </ol>
      <strong>{match.visitScore}</strong>
    </div>
  );
}

export default function X01Scoreboard({
  match,
  playerName,
}: {
  match: X01Match;
  playerName: string;
}) {
  const { t } = useTranslation();
  const { settings } = match;
  const sets = settings.format === "sets";
  const target = sets ? settings.setsToWin : settings.legsToWin;
  const finishes = {
    straight: t("x01.finish.straight"),
    double: t("x01.finish.double"),
    master: t("x01.finish.master"),
  };
  const names = { human: playerName, bot: t("trainingDartbot.name") };
  const humanTurn = match.current === "human" && match.phase === "throwing";
  const showVisit =
    match.phase === "throwing" ||
    (match.phase === "visitEnd" && match.current === "bot");
  return (
    <section className="x01-scores" aria-label={t("x01.scoreboard")}>
      <div className="x01-format">
        <span>
          {settings.startScore} · {finishes[settings.outRule]}
        </span>
        <span>
          {t(sets ? "x01.sets" : "x01.legs")} ·{" "}
          {t("x01.firstTo", { count: target })}
        </span>
      </div>
      <div className="x01-sides">
        {(["human", "bot"] as const).map((player) => {
          const side = match.players[player];
          return (
            <div
              className="x01-side"
              key={player}
              data-active={match.current === player}
            >
              <h2 title={names[player]}>
                <span aria-hidden="true" />
                <bdi>{names[player]}</bdi>
              </h2>
              <p
                className="x01-remaining"
                data-digits={String(settings.startScore).length}
              >
                <span className="sr-only">{t("x01.remaining")} </span>
                {side.remaining}
              </p>
              <dl className="x01-side-stats">
                {sets && (
                  <div>
                    <dt>{t("x01.sets")}</dt>
                    <dd>{side.sets}</dd>
                  </div>
                )}
                <div>
                  <dt>{t("x01.legs")}</dt>
                  <dd>{side.legs}</dd>
                </div>
                <div>
                  <dt>{t("x01.averageShort")}</dt>
                  <dd>{x01Average(side)}</dd>
                </div>
              </dl>
              {!side.opened && (
                <span className="x01-not-in">{t("x01.notIn")}</span>
              )}
            </div>
          );
        })}
      </div>
      {showVisit && <Visit match={match} />}
      {humanTurn && settings.hints && <X01CheckoutGuide match={match} />}
    </section>
  );
}

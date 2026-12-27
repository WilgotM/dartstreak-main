import { useTranslation } from "react-i18next";
import { ArrowRight, RotateCcw, Undo2 } from "lucide-react";
import { x01Average, type X01Match } from "@/lib/x01Match";

interface FinishProps {
  match: X01Match;
  playerName: string;
  onAdvance: () => void;
  onRematch: () => void;
  onSettings: () => void;
  onUndo: () => void;
  canUndo: boolean;
  waiting: boolean;
}

export default function Finish({
  match,
  playerName,
  onAdvance,
  onRematch,
  onSettings,
  onUndo,
  canUndo,
  waiting,
}: FinishProps) {
  const { t } = useTranslation();
  const { human, bot } = match.players;
  const final = match.phase === "matchEnd";
  const name =
    match.legWinner === "human" ? playerName : t("trainingDartbot.name");
  const title = final
    ? t("x01.matchWinner", { name })
    : match.setWon
      ? t("xgame.setWinner", { name })
      : t("x01.legWinner", { name });
  const statRows = [
    [t("x01.average"), x01Average(human), x01Average(bot)],
    [t("x01.stats.legsWon"), human.stats.legsWon, bot.stats.legsWon],
    [t("x01.stats.bestVisit"), human.stats.bestVisit, bot.stats.bestVisit],
    [
      t("x01.stats.highestCheckout"),
      human.stats.highestCheckout,
      bot.stats.highestCheckout,
    ],
    [
      t("x01.stats.oneEighties"),
      human.stats.oneEighties,
      bot.stats.oneEighties,
    ],
  ];
  const score = match.settings.format === "sets" ? "sets" : "legs";
  return (
    <section className="x01-finish" aria-labelledby="x01-result-title">
      <p className="x01-finish-checkout">
        {t("x01.checkout")} · {match.visitStart}
      </p>
      <h1 id="x01-result-title" role="status">
        {title}
      </h1>
      {match.visitInput === "darts" && (
        <ol className="x01-finish-darts" aria-label={t("x01.checkout")}>
          {match.darts.map((dart, i) => (
            <li key={i}>
              {dart.label === "BULL"
                ? t("x01.bull")
                : dart.score === 0
                  ? t("trainingDartbot.miss")
                  : dart.label}
            </li>
          ))}
        </ol>
      )}
      {final && (
        <>
          <div
            className="x01-final-score"
            aria-label={t(score === "sets" ? "x01.sets" : "x01.legs")}
          >
            <strong data-winner={match.winner === "human"}>
              {human[score]}
            </strong>
            <span>–</span>
            <strong data-winner={match.winner === "bot"}>{bot[score]}</strong>
          </div>
          <table>
            <caption className="sr-only">{t("x01.matchStats")}</caption>
            <thead>
              <tr>
                <th />
                <th scope="col" title={playerName}>
                  {playerName}
                </th>
                <th scope="col">{t("trainingDartbot.name")}</th>
              </tr>
            </thead>
            <tbody>
              {statRows.map(([label, left, right]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{left}</td>
                  <td>{right}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {waiting && <p role="status">{t("x01.removeDarts")}</p>}
      <div className="x01-finish-actions">
        {final ? (
          <>
            <button
              type="button"
              className="pill"
              disabled={waiting}
              onClick={onRematch}
            >
              <RotateCcw size={18} aria-hidden="true" />
              {t("x01.rematch")}
            </button>
            <button type="button" className="ghost-pill" onClick={onSettings}>
              {t("x01.changeSettings")}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="pill"
            disabled={waiting}
            onClick={onAdvance}
          >
            {match.setWon ? t("xgame.nextSet") : t("x01.nextLeg")}
            <ArrowRight size={19} aria-hidden="true" />
          </button>
        )}
        {canUndo && (
          <button type="button" className="x01-input-action" onClick={onUndo}>
            <Undo2 size={17} aria-hidden="true" />
            {t("x01.undo")}
          </button>
        )}
      </div>
    </section>
  );
}

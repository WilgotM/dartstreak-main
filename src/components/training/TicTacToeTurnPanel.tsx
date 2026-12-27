import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Undo2 } from "lucide-react";
import type { ThrowInputEntry } from "@/features/party/grid";

interface Props {
  player: string;
  throws: ThrowInputEntry[];
  automatic: boolean;
  disabled: boolean;
  canUndo: boolean;
  waiting: boolean;
  targetLegs: number;
  onAddThrow: (entry: ThrowInputEntry) => void;
  onUndo: () => void;
}

export default function TicTacToeTurnPanel({
  player,
  throws,
  automatic,
  disabled,
  canUndo,
  waiting,
  targetLegs,
  onAddThrow,
  onUndo,
}: Props) {
  const { t } = useTranslation();
  const [factor, setFactor] = useState(1);
  const locked = disabled || waiting || throws.length >= 3;
  const add = (value: number) => {
    const multiplier = value > 20 || value === 0 ? 1 : factor;
    onAddThrow({
      score: value * multiplier,
      label:
        value === 0
          ? "MISS"
          : value === 50
            ? "BULL"
            : value === 25
              ? "25"
              : ["", "S", "D", "T"][multiplier] + value,
      isDouble: multiplier === 2 || value === 50,
    });
    setFactor(1);
  };
  return (
    <section className="grid-turn">
      <div className="grid-turn-name">
        <strong>{t("trainingTicTacToe.status.currentTurn", { player })}</strong>
        {targetLegs > 0 && (
          <span>
            {t("trainingTicTacToe.status.firstTo", { legs: targetLegs })}
          </span>
        )}
      </div>
      <div className="grid-throws" role="status">
        {[0, 1, 2].map((n) => (
          <span key={n}>
            {throws[n]?.label === "MISS"
              ? t("trainingTicTacToe.turn.miss")
              : (throws[n]?.label ?? "–")}
          </span>
        ))}
        <strong>{throws.reduce((sum, dart) => sum + dart.score, 0)}</strong>
      </div>
      {automatic ? (
        <button
          className="party-tool"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 aria-hidden />
          {t("trainingTicTacToe.turn.undo")}
        </button>
      ) : (
        <>
          <div className="party-segments">
            {[
              t("trainingTicTacToe.turn.single"),
              t("trainingTicTacToe.turn.double"),
              t("trainingTicTacToe.turn.triple"),
            ].map((label, i) => (
              <button
                key={i}
                disabled={locked}
                aria-pressed={i + 1 === factor}
                onClick={() => setFactor(i + 1)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid-pad">
            {Array.from({ length: 20 }, (_, i) => (
              <button key={i} disabled={locked} onClick={() => add(i + 1)}>
                {i + 1}
              </button>
            ))}
          </div>
          <div className="grid-special">
            <button disabled={locked} onClick={() => add(0)}>
              {t("trainingTicTacToe.turn.miss")}
            </button>
            <button disabled={locked} onClick={() => add(25)}>
              25
            </button>
            <button disabled={locked} onClick={() => add(50)}>
              {t("dartControls.bull")}
            </button>
            <button
              className="circle-button"
              disabled={disabled || !canUndo}
              aria-label={t("trainingTicTacToe.turn.undo")}
              onClick={onUndo}
            >
              <Undo2 size={18} />
            </button>
          </div>
        </>
      )}
      {waiting && (
        <p role="status">
          {automatic
            ? t("scoring.takeout")
            : t("trainingTicTacToe.turn.noPossibleSquares")}
        </p>
      )}
    </section>
  );
}

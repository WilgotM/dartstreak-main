import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Undo2 } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import DartPad from "@/features/x01/DartPad";
import VisitKeypad from "@/features/x01/VisitKeypad";
import type { X01Dart, X01Match } from "@/lib/x01Match";

interface X01ScoreInputProps {
  match: X01Match;
  disabled: boolean;
  canUndo: boolean;
  boardReady?: boolean;
  waiting?: boolean;
  onDarts: (darts: X01Dart[], total?: boolean) => void;
  onBust: () => void;
  onUndo: () => void;
}

export default function X01ScoreInput({
  match,
  disabled,
  canUndo,
  boardReady,
  waiting,
  onDarts,
  onBust,
  onUndo,
}: X01ScoreInputProps) {
  const { t } = useTranslation();
  // Keep the preferred method between visits. Each keypad owns only the
  // current visit's draft, which clears on handover, undo or a new leg.
  const [mode, setMode] = useState("visit");
  if (
    match.current !== "human" ||
    match.phase === "matchEnd" ||
    match.phase === "legEnd"
  )
    return null;
  const undo = (
    <button
      className="x01-input-action"
      type="button"
      onClick={onUndo}
      disabled={disabled || !canUndo}
    >
      <Undo2 size={17} aria-hidden="true" />
      {t("x01.undo")}
    </button>
  );
  const bust = (
    <button
      className="x01-input-action"
      type="button"
      onClick={onBust}
      disabled={disabled}
    >
      {t("x01.bust")}
    </button>
  );
  if (match.phase === "visitEnd") {
    return (
      <section className="x01-visit-result" data-paused={disabled}>
        <div role="status">
          <strong>{match.bust ? t("x01.bust") : match.visitScore}</strong>
          <p>
            {match.bust
              ? t("x01.bustDescription")
              : t("x01.visitRecorded", { score: match.visitScore })}
          </p>
          <p>
            {waiting
              ? t("x01.removeDarts")
              : t("x01.upNext", { name: t("trainingDartbot.name") })}
          </p>
        </div>
        {undo}
      </section>
    );
  }
  if (boardReady) {
    return (
      <section className="x01-input-actions">
        <p role="status">{t("x01.yourTurn")}</p>
        {undo}
      </section>
    );
  }
  const inputMode = match.darts.length ? "dart" : mode;
  return (
    <section className="x01-score-input" aria-label={t("x01.yourVisit")}>
      <ToggleGroup
        type="single"
        className="x01-segment"
        value={inputMode}
        aria-label={t("x01.inputMode")}
        onValueChange={(value) => {
          if (value) setMode(value);
        }}
        disabled={disabled || match.darts.length > 0}
      >
        <ToggleGroupItem value="visit">{t("x01.wholeVisit")}</ToggleGroupItem>
        <ToggleGroupItem value="dart">{t("x01.perDart")}</ToggleGroupItem>
      </ToggleGroup>
      {inputMode === "visit" ? (
        <VisitKeypad
          match={match}
          disabled={disabled}
          onDarts={onDarts}
          undo={undo}
          bust={bust}
        />
      ) : (
        <>
          <DartPad disabled={disabled} onDarts={onDarts} />
          <div className="x01-input-actions">
            {undo}
            {bust}
          </div>
        </>
      )}
    </section>
  );
}

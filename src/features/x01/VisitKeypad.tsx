import { useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Delete, Target } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  findX01Visit,
  getX01Checkout,
  type X01Dart,
  type X01Match,
} from "@/lib/x01Match";

const QUICK_SCORES = [0, 26, 60, 85, 100, 140, 180];
const DART_COUNTS = [1, 2, 3];

interface VisitKeypadProps {
  match: X01Match;
  disabled: boolean;
  onDarts: (darts: X01Dart[], total: boolean) => void;
  undo: ReactNode;
  bust: ReactNode;
}

export default function VisitKeypad({
  match,
  disabled,
  onDarts,
  undo,
  bust,
}: VisitKeypadProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [total, setTotal] = useState("");
  const [dartCount, setDartCount] = useState(3);
  const [error, setError] = useState(false);
  const { remaining, opened } = match.players.human;
  const checkout = total !== "" && Number(total) === remaining;
  const canFinish =
    match.settings.hints &&
    opened &&
    !!getX01Checkout(remaining, 3, match.settings.outRule);
  const quickScores = QUICK_SCORES.filter(
    (value) => value < remaining || (value === remaining && !canFinish),
  );
  const counts = useMemo(
    () =>
      checkout
        ? DART_COUNTS.filter((count) => findX01Visit(match, remaining, count))
        : [],
    [checkout, match, remaining],
  );

  const edit = (value: string) => {
    setTotal(value.replace(/\D/g, "").slice(0, 3));
    setError(false);
    setDartCount(3);
  };

  const submit = (value: string) => {
    if (disabled || value === "") return;
    const score = Number(value);
    const darts = findX01Visit(
      match,
      score,
      score === remaining ? dartCount : 3,
    );
    if (!darts) {
      setTotal(value);
      setError(true);
      input.current?.focus({ preventScroll: true });
      input.current?.select();
      return;
    }
    onDarts(darts, true);
  };

  return (
    <form
      className="x01-visit-keypad"
      onSubmit={(event) => {
        event.preventDefault();
        submit(total);
      }}
    >
      <div className="x01-total-row">
        <div className="x01-total">
          <label className="sr-only" htmlFor="x01-visit-score">
            {t("x01.visitScore")}
          </label>
          <Input
            ref={input}
            id="x01-visit-score"
            type="text"
            inputMode="none"
            autoComplete="off"
            maxLength={3}
            placeholder="0–180"
            autoFocus
            disabled={disabled}
            value={total}
            aria-invalid={error}
            aria-describedby={error ? "x01-input-error" : undefined}
            onChange={(event) => edit(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
          />
          <button
            type="button"
            aria-label={t("xgame.deleteDigit")}
            disabled={disabled || total === ""}
            onClick={() => edit(total.slice(0, -1))}
          >
            <Delete aria-hidden="true" />
          </button>
        </div>
        <button
          type="submit"
          className="pill"
          disabled={disabled || total === ""}
        >
          {t("x01.record")}
          <ArrowRight size={19} aria-hidden="true" />
        </button>
      </div>
      {checkout && counts.length > 0 ? (
        <div className="x01-checkout-count">
          <span id="x01-count-label">{t("x01.checkoutDarts")}</span>
          <ToggleGroup
            type="single"
            className="x01-segment"
            value={String(dartCount)}
            disabled={disabled}
            aria-labelledby="x01-count-label"
            onValueChange={(value) => {
              if (value) setDartCount(Number(value));
            }}
          >
            {DART_COUNTS.map((count) => (
              <ToggleGroupItem
                key={count}
                value={String(count)}
                disabled={!counts.includes(count)}
              >
                {count}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      ) : (
        <div
          className="x01-quick"
          role="group"
          aria-label={t("xgame.quickScores")}
        >
          {quickScores.map((score) => (
            <button
              type="button"
              key={score}
              disabled={disabled}
              onClick={() => {
                if (score === remaining) edit(String(score));
                else submit(String(score));
              }}
            >
              {score}
            </button>
          ))}
          {canFinish && (
            <button
              type="button"
              className="x01-finish-key"
              disabled={disabled}
              aria-label={`${t("x01.checkout")} ${remaining}`}
              onClick={() => edit(String(remaining))}
            >
              <Target size={14} aria-hidden="true" />
              {remaining}
            </button>
          )}
        </div>
      )}
      {error && (
        <p id="x01-input-error" role="alert" className="x01-error">
          {t("x01.invalidVisit")}
        </p>
      )}
      <div className="x01-number-pad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((number) => (
          <button
            type="button"
            key={number}
            disabled={disabled}
            onClick={() => edit(error ? String(number) : total + number)}
          >
            {number}
          </button>
        ))}
        {undo}
        <button
          type="button"
          aria-label={`${t("x01.visitScore")} 0`}
          disabled={disabled}
          onClick={() => edit(error ? "0" : total + "0")}
        >
          0
        </button>
        {bust}
      </div>
    </form>
  );
}

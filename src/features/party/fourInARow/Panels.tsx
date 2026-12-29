import { isTV } from "@/tv";
import { useTranslation } from "react-i18next";
import { Undo2 } from "lucide-react";
import DartPad from "@/components/training/DartPad";
import PartyPanel, { type PanelProps } from "../PartyPanel";
import { routes, targets, total, turnOver, type Dart, type Game } from "./game";

export function Panel(props: PanelProps) {
  return (
    <PartyPanel
      {...props}
      prefix="four"
      fallbackFocus=".four-rematch, .four-demo, .four-enter, .four-column:enabled, .four-match:not(:has(.four-demo, .four-enter, .four-column:enabled)) .match-menu-trigger:enabled"
    />
  );
}

export function Rules({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel title={t("trainingLastOrders.rules.title")} className="four-rules" onClose={onClose}>
      <ol>
        <li>{t("trainingFourInARow.rules.aim")}</li>
        <li>{t("trainingFourInARow.rules.turn")}</li>
        <li>{t("trainingFourInARow.rules.win")}</li>
      </ol>
      <h3>{t("scoring.manual")}</h3>
      <p>{t("trainingFourInARow.rules.manual")}</p>
      <h3>{t("scoring.name")}</h3>
      <p>{t("trainingFourInARow.rules.board")}</p>
      <p>{t("trainingLastOrders.rules.correction")}</p>
      <button type="button" className="pill" onClick={onClose}>
        {t("common.close")}
      </button>
    </Panel>
  );
}

interface SlotsProps {
  game: Game;
  onSelect?: (index: number) => void;
  active?: number;
  add?: boolean;
}

export function Slots({ game, onSelect, active, add }: SlotsProps) {
  const { t } = useTranslation();
  return (
    <div className="four-slots">
      {[0, 1, 2].map((index) => {
        const dart = game.darts[index];
        const label = !dart
          ? ""
          : dart.score === 0
            ? t("trainingDartbot.miss")
            : dart.score === 50
              ? t("dartControls.bull")
              : dart.label;
        const editable =
          onSelect && (dart || (add && index === game.darts.length && !turnOver(game)));
        const action = editable
          ? dart
            ? "trainingLastOrders.correct"
            : "trainingLastOrders.enter"
          : "trainingDartbot.dart";
        return (
          <button
            type="button"
            key={index}
            disabled={!editable}
            data-filled={!!dart}
            aria-current={index === active ? "step" : undefined}
            aria-label={[t(action, { index: index + 1 }), label].filter(Boolean).join(" · ")}
            onClick={() => onSelect(index)}
          >
            {dart ? (
              label
            ) : (
              <svg
                aria-hidden="true"
                viewBox="0 0 34 28"
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
              >
                <path d="M31 2 4 25" strokeWidth="1.5" />
                <path d="m17 14 9-8" strokeWidth="3.5" />
                <path d="m4 25-1-8 9-8 1 8 8 2-9 7Z" strokeWidth="1.5" />
              </svg>
            )}
          </button>
        );
      })}
      <strong aria-label={t("trainingTicTacToe.turn.total")}>{total(game)}</strong>
    </div>
  );
}

interface EntryProps {
  game: Game;
  name: string;
  index: number;
  previous: boolean;
  missing: boolean;
  onClose: () => void;
  onSelect: (index: number) => void;
  onRecord: (dart: Dart) => void;
  onUndo?: () => void;
}

export function Entry({
  game,
  name,
  index,
  previous,
  missing,
  onClose,
  onSelect,
  onRecord,
  onUndo,
}: EntryProps) {
  const { t } = useTranslation();
  const editing = index < game.darts.length;
  const plans = editing ? null : routes(game);
  const title = editing
    ? t("trainingLastOrders.correct", { index: index + 1 })
    : t(missing ? "trainingLastOrders.missing" : "trainingLastOrders.manual");
  return (
    <Panel title={title} className="four-pad" onClose={onClose}>
      <div className="four-pad-info" data-side={game.current}>
        <p>
          {previous
            ? t("trainingLastOrders.previousTurn", { player: name })
            : t("trainingLastOrders.active", { player: name, index: index + 1 })}
        </p>
        <Slots
          game={game}
          active={index}
          onSelect={missing ? undefined : onSelect}
          add={!isTV && !previous}
        />
        <div className="four-pad-targets" aria-label={t("trainingFourInARow.columns")}>
          {targets.map((target, col) => (
            <span key={target} data-full={game.board[col] !== null}>
              {target}
              <small>{plans?.get(target)?.darts.map((dart) => dart.label).join("·")}</small>
            </span>
          ))}
        </div>
        {missing && <p>{t("trainingLastOrders.unreadHint")}</p>}
      </div>
      <DartPad key={index} disabled={false} onDarts={([dart]) => onRecord(dart)} />
      {onUndo && (
        <button type="button" className="four-undo" onClick={onUndo}>
          <Undo2 aria-hidden size={18} />
          {t("dartControls.undo")}
        </button>
      )}
    </Panel>
  );
}

import { isTV } from "@/tv";
import { Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import DartPad from "@/components/training/DartPad";
import type { PadDart } from "@/lib/padDart";
import { Caps, Mug, Sign } from "./Artwork";
import { beforeDart, glassSize, perfectMin, type LastOrdersGame } from "./game";
import { Panel } from "./Panel";
import { DartSlots } from "./Scoreboard";

interface EntryProps {
  game: LastOrdersGame;
  index: number;
  previousTurn?: boolean;
  onSelect: (index: number) => void;
  onRecord: (index: number, dart: PadDart) => void;
  onUndo: () => void;
  onClose: () => void;
}

export default function EntryPanel({
  game,
  index,
  previousTurn,
  onSelect,
  onRecord,
  onUndo,
  onClose,
}: EntryProps) {
  const { t } = useTranslation();
  // When editing a dart show the glass and the event that applied to that
  // throw. Later throws are replayed from the same snapshot on submission.
  const snapshot = beforeDart(game, index);
  const editing = snapshot !== game;
  const { current, event, players } = snapshot;
  const player = players[current];
  const title = editing
    ? t("trainingLastOrders.correct", { index: index + 1 })
    : t("trainingLastOrders.manual");
  return (
    <Panel title={title} onClose={onClose} className="lo-pad">
      <div className="lo-pad-preview" style={{ "--seat": player.color } as React.CSSProperties}>
        <Sign />
        <Mug
          ml={player.ml}
          keg={event?.name === "hotPotato" && current === event.holder}
          frozen={event?.name === "frozenGlass"}
        />
        <Caps count={player.caps} />
      </div>
      <p className="lo-pad-hint" role="status">
        {t("trainingLastOrders.padHint", {
          player: player.name,
          ml: player.ml,
          index: index + 1,
        })}
      </p>
      <DartSlots
        game={game}
        onSelect={onSelect}
        selected={index}
        correctionsOnly={isTV || previousTurn}
      />
      <p className="lo-pad-event" role="status">
        {event ? (
          <>
            <strong>{t(`trainingLastOrders.events.${event.name}.name`)} </strong>
            {t(`trainingLastOrders.events.${event.name}.call`)}
            {event.name === "angryBartender" && " " + event.sectors.join(", ")}
            {event.name !== "kegExplosion" &&
              " " + t(`trainingLastOrders.events.${event.name}.short`)}
            {"remaining" in event &&
              " · " +
                t("trainingLastOrders.dartCount", { count: event.remaining }) +
                " " +
                t("trainingLastOrders.remaining")}
          </>
        ) : (
          t("trainingLastOrders.target", {
            min: perfectMin - player.ml,
            max: glassSize - player.ml,
          })
        )}
      </p>
      <DartPad disabled={false} onDarts={([dart]) => onRecord(index, dart)} />
      <button type="button" className="lo-action" disabled={!game.previous} onClick={onUndo}>
        <Undo2 aria-hidden size={18} /> {t("dartControls.undo")}
      </button>
    </Panel>
  );
}

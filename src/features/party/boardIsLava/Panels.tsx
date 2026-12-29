import { useState } from "react";
import { preload } from "react-dom";
import { useTranslation } from "react-i18next";
import { Play, Undo2 } from "lucide-react";
import DartPad from "@/components/training/DartPad";
import { useBoardState } from "@/features/scoring/useBoard";
import PartyPanel, { type PanelProps } from "../PartyPanel";
import PartyRoster, { type LobbyProps } from "../PartyRoster";
import {
  colours,
  currentPlayer,
  dartLabel,
  editableTurn,
  padDart,
  type Dart,
  type Game,
} from "./game";

export function Panel(props: PanelProps) {
  return (
    <PartyPanel
      {...props}
      prefix="lava"
      fallbackFocus=".lava-again, .lava-play, .lava-match[data-automatic='false'][data-complete='false'] .lava-target, .lava-match[data-automatic=true] .match-menu-trigger:enabled"
    />
  );
}

export function Lobby({ onClose, ...roster }: LobbyProps) {
  const { t } = useTranslation();
  const board = useBoardState();
  preload("/board-is-lava/crater.webp", { as: "image" });
  return (
    <Panel title={t("trainingLastOrders.roster")} onClose={onClose} className="lava-lobby">
      <PartyRoster prefix="lava" colours={colours} {...roster} />
      {board.mode === "board" && board.status === "stopped" && (
        <p role="status">{t("scoring.stopped")}</p>
      )}
      {board.mode === "manual" && (
        <button
          type="button"
          className="roster-without"
          disabled={!!roster.setup.error}
          onClick={() => roster.onStart(true)}
        >
          <Play size={16} aria-hidden fill="currentColor" />
          {t("trainingLastOrders.setup.demo")}
        </button>
      )}
    </Panel>
  );
}

export function Rules({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel title={t("trainingLastOrders.rules.title")} onClose={onClose} className="lava-rules">
      {["aim", "score", "bull", "win", "entry", "correct"].map((rule) => (
        <section key={rule}>
          <h3>{t(`trainingBoardIsLava.rules.${rule}.title`)}</h3>
          <p>{t(`trainingBoardIsLava.rules.${rule}.body`)}</p>
        </section>
      ))}
      <button type="button" className="pill" onClick={onClose}>
        {t("common.close")}
      </button>
    </Panel>
  );
}

export type Entry = "edit" | "fill" | "enter";

interface EditorProps {
  game: Game;
  mode: Entry;
  selected?: number;
  onClose: () => void;
  onEntry: (index: number, dart: Dart) => void;
  onUndo: () => void;
}

export function Editor({ game, mode, selected, onClose, onEntry, onUndo }: EditorProps) {
  const { t } = useTranslation();
  const editing = mode === "edit";
  const turn = editing ? editableTurn(game) : game;
  const [index, setIndex] = useState(
    editing ? (selected ?? (turn?.darts.length ?? 1) - 1) : game.darts.length,
  );
  const title = t(
    mode === "fill"
      ? "trainingLastOrders.missing"
      : editing
        ? "trainingLastOrders.correctDart"
        : "trainingLastOrders.manual",
  );
  return (
    <Panel title={title} className="lava-editor" onClose={onClose}>
      {turn && (
        <>
          <p>
            {turn === game
              ? t("trainingLastOrders.active", {
                  player: currentPlayer(turn).name,
                  index: index + 1,
                })
              : t("trainingLastOrders.previousTurn", { player: currentPlayer(turn).name })}
          </p>
          {editing && (
            <div className="lava-entries">
              {turn.darts.map((d, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-pressed={i === index}
                  aria-label={
                    t("trainingLastOrders.correct", { index: i + 1 }) +
                    " · " +
                    dartLabel(d, t("trainingDartbot.miss"))
                  }
                >
                  {i + 1} · {dartLabel(d, t("trainingDartbot.miss"))}
                </button>
              ))}
            </div>
          )}
          {mode === "fill" && <p>{t("trainingLastOrders.unreadHint")}</p>}
          <DartPad
            key={index}
            disabled={false}
            onDarts={([dart]) => onEntry(index, padDart(dart))}
          />
          {editing && (
            <button type="button" className="ghost-pill" onClick={onUndo}>
              <Undo2 aria-hidden size={17} /> {t("dartControls.undo")}
            </button>
          )}
        </>
      )}
    </Panel>
  );
}

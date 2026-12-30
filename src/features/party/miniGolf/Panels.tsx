import { isTV } from "@/tv";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Undo2 } from "lucide-react";
import PartyRoster, { type LobbyProps } from "../PartyRoster";
import PartyPanel, { type PanelProps } from "../PartyPanel";
import {
  beforeStroke,
  colours,
  correctableTurn,
  courseOf,
  playerOf,
  type Game,
  type Hole,
} from "./game";
import { Compass } from "./Compass";
import { miss, neutralPutt, type Stroke } from "./physics";

export function Panel(props: PanelProps) {
  return (
    <PartyPanel
      {...props}
      prefix="mg"
      fallbackFocus=".mg-result-actions button, .mg-go, .mg-play .mg-shoot, .mg-match .match-menu-trigger:enabled"
    />
  );
}

export function Rules({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel className="mg-rules" title={t("trainingMiniGolf.rules.title")} onClose={onClose}>
      {["aim", "turn", "finale", "manual", "correction"].map((rule) => (
        <div key={rule}>
          <h3>{t(`trainingMiniGolf.rules.${rule}.title`)}</h3>
          <p>{t(`trainingMiniGolf.rules.${rule}.body`)}</p>
        </div>
      ))}
      <button type="button" className="pill" onClick={onClose}>
        {t("common.close")}
      </button>
    </Panel>
  );
}

export function Lobby({ onClose, ...roster }: LobbyProps) {
  const { t } = useTranslation();
  return (
    <Panel className="mg-lobby" title={t("trainingLastOrders.roster")} onClose={onClose}>
      <PartyRoster prefix="mg" colours={colours} {...roster} />
    </Panel>
  );
}

interface EditorProps {
  game: Game<Hole>;
  missing: boolean;
  onClose: () => void;
  onEntry: (index: number, shot: Stroke) => void;
  onUndo: () => void;
}

export function Editor({ game, missing, onClose, onEntry, onUndo }: EditorProps) {
  const { t } = useTranslation();
  const turn = missing ? game : correctableTurn(game);
  const [index, setIndex] = useState(
    missing ? game.darts.length : (turn?.darts.length ?? 0) - 1,
  );
  const [aim, setAim] = useState<Stroke | null>(null);
  const before = missing ? game : turn && beforeStroke(turn, index);
  const original = turn?.darts[index];
  const putting = !!before?.engine.puttRadius(courseOf(before), playerOf(before).pos);
  const shot =
    aim ??
    (original && original.label !== miss.label
      ? original
      : putting
        ? neutralPutt
        : before && before.engine.defaultAim(courseOf(before), playerOf(before).pos));
  return (
    <Panel
      className="mg-editor"
      title={t(missing ? "trainingLastOrders.missing" : "trainingLastOrders.correctDart")}
      onClose={onClose}
    >
      {turn && (
        <>
          <p>
            {turn === game
              ? t("trainingLastOrders.active", {
                  player: playerOf(turn).name,
                  index: index + 1,
                })
              : t("trainingLastOrders.previousTurn", { player: playerOf(turn).name })}
          </p>
          {!missing && (
            <div className="mg-throws">
              {turn.darts.map((dart, i) => {
                const label =
                  dart.label === miss.label ? t("trainingMiniGolf.miss") : dart.label;
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={i === index}
                    aria-label={
                      t("trainingLastOrders.correct", { index: i + 1 }) + " · " + label
                    }
                    onClick={() => {
                      setIndex(i);
                      setAim(null);
                    }}
                  >
                    {i + 1} · {label}
                  </button>
                );
              })}
            </div>
          )}
          <div className="mg-entry">
            <Compass
              size={304}
              putting={putting}
              aim={shot}
              onAim={setAim}
              onStroke={(stroke) => onEntry(index, stroke)}
              preview
            />
          </div>
          <p>
            {t(
              isTV
                ? "trainingMiniGolf.remoteAim"
                : missing
                  ? "trainingLastOrders.unreadHint"
                  : "trainingMiniGolf.correctHint",
            )}
          </p>
          <button type="button" className="pill" onClick={() => onEntry(index, miss)}>
            {t("trainingMiniGolf.miss")}
          </button>
        </>
      )}
      {!missing && (
        <button type="button" className="ghost-pill" onClick={onUndo}>
          <Undo2 size={17} aria-hidden />
          {t("dartControls.undo")}
        </button>
      )}
    </Panel>
  );
}

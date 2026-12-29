import { isTV } from "@/tv";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Undo2 } from "lucide-react";
import PartyPanel, { type PanelProps } from "../PartyPanel";
import PartyRoster, { type LobbyProps } from "../PartyRoster";
import { useBoardState } from "@/features/scoring/useBoard";
import { Compass } from "../miniGolf/Compass";
import type { Stroke } from "../miniGolf/physics";
import { colours, editableSeat, frameOf, type Game } from "./game";
import { miss, powerAt, shotAt, targetRadius, type Shot } from "./lane";

export function Panel(props: PanelProps) {
  return (
    <PartyPanel
      prefix="mg"
      fallbackFocus=".bowl-again, .bowl-play, .bowl-stage .mg-shoot, .bowl-match .match-menu-trigger:enabled"
      {...props}
    />
  );
}

export function Lobby({ onClose, ...props }: LobbyProps) {
  const { t } = useTranslation();
  const board = useBoardState();
  return (
    <Panel
      className="mg-lobby bowl-setup"
      title={t("trainingLastOrders.roster")}
      onClose={onClose}
    >
      <PartyRoster prefix="mg" colours={colours} {...props} />
      {board.mode !== "board" && (
        <button
          type="button"
          className="roster-without"
          disabled={!!props.setup.error}
          onClick={() => props.onStart(true)}
        >
          {t("trainingLastOrders.setup.demo")}
        </button>
      )}
    </Panel>
  );
}

export function Rules({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel
      className="mg-rules bowl-setup"
      title={t("trainingBowling.rules.title")}
      onClose={onClose}
    >
      {["aim", "hook", "points", "turn", "input"].map((k) => (
        <div key={k}>
          <h3>{t("trainingBowling.rules." + k + ".title")}</h3>
          <p>{t("trainingBowling.rules." + k + ".body")}</p>
        </div>
      ))}
      <button className="pill" type="button" onClick={onClose}>
        {t("common.close")}
      </button>
    </Panel>
  );
}

function fromStroke(stroke: Stroke) {
  // The golf compass reserves the innermost 2% for a minimum putt.
  const r = stroke.power <= 0.02 ? 0 : Math.min(stroke.power, 0.999999);
  return shotAt(Math.cos(stroke.angle) * r, Math.sin(stroke.angle) * r);
}

export function Dial({
  shot,
  onAim,
  onRoll,
  focus = false,
}: {
  shot: Shot;
  onAim: (s: Shot | null) => void;
  onRoll?: (s: Shot) => void;
  focus?: boolean;
}) {
  const { t } = useTranslation();
  const aim = {
    angle: shot.x || shot.y ? Math.atan2(shot.y, shot.x) : -Math.PI / 2,
    power: Math.hypot(shot.x, shot.y),
    label: shot.label,
  };
  return (
    <Compass
      size={304}
      preview
      autoFocus={focus}
      aim={aim}
      aimLabel={t("trainingBowling.aim", {
        hit: shot.label,
        power: Math.round(powerAt(shot.x, shot.y) * 100),
      })}
      onAim={(s) => onAim(s ? fromStroke(s) : null)}
      onStroke={onRoll ? (s) => onRoll(fromStroke(s)) : undefined}
    />
  );
}

export function Editor({
  game,
  missing,
  onClose,
  onEntry,
  onUndo,
}: {
  game: Game;
  missing: boolean;
  onClose: () => void;
  onEntry: (index: number, shot: Shot) => void;
  onUndo: () => void;
}) {
  const { t } = useTranslation();
  const seat = missing ? game : editableSeat(game);
  const player = game.players[seat.current],
    frame = player.frames[seat.frame];
  const [index, setIndex] = useState(missing ? frameOf(game).length : frame.length - 1);
  const [aim, setAim] = useState<Shot | null>(null);
  const original = frame[index]?.shot;
  const shot =
    aim ?? (original && original.label !== "MISS" ? original : shotAt(0, -targetRadius));
  return (
    <Panel
      className="mg-editor"
      title={t(missing ? "trainingLastOrders.missing" : "trainingLastOrders.correctDart")}
      onClose={onClose}
    >
      <p>
        {player.name} ·{" "}
        {t("trainingBowling.frame", { index: seat.frame + 1, length: game.lanes.length })} ·{" "}
        {t("trainingBowling.ball", { count: index + 1 })}
      </p>
      {!missing && (
        <div className="mg-throws">
          {frame.map((r, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={i === index}
              onClick={() => {
                setIndex(i);
                setAim(null);
              }}
            >
              {i + 1} ·{" "}
              {r.shot.label === "MISS" ? t("trainingMiniGolf.miss") : r.shot.label}
            </button>
          ))}
        </div>
      )}
      <div className="mg-entry">
        <Dial shot={shot} onAim={setAim} onRoll={(s) => onEntry(index, s)} />
      </div>
      <p>
        {t(
          isTV
            ? "trainingMiniGolf.remoteAim"
            : missing
              ? "trainingLastOrders.unreadHint"
              : "trainingBowling.correction",
        )}
      </p>
      <button className="pill" type="button" onClick={() => onEntry(index, miss)}>
        {t("trainingMiniGolf.miss")}
      </button>
      {!missing && (
        <button className="ghost-pill" type="button" onClick={onUndo}>
          <Undo2 aria-hidden size={17} />
          {t("trainingBowling.undo")}
        </button>
      )}
    </Panel>
  );
}

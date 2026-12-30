import { memo, useId, useLayoutEffect, useRef, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { ListOrdered, RotateCcw, Trophy } from "lucide-react";
import { Logo } from "@/components/Logo";
import { count, pins } from "./lane";
import {
  finalFrame,
  frameOf,
  playerOf,
  scorecard,
  standings,
  type Bowler,
  type Game,
  type Frame,
} from "./game";
import type { Play } from "./session";
import { Panel } from "./Panels";

function Marks({ frame, final }: { frame: Frame; final: boolean }) {
  const marks = frame.map((r) => r.mark);
  if (!final && marks[0] === "X") marks.unshift("");
  return (
    <span className="bowl-marks">
      {Array.from({ length: final ? 3 : 2 }, (_, i) => (
        <b key={i} data-bonus={marks[i] === "X" || marks[i] === "/"}>
          {marks[i]}
        </b>
      ))}
    </span>
  );
}

// Aiming and animating a throw leave the other players' scorecards unchanged.
const PlayerRow = memo(function PlayerRow({
  player,
  nameId,
  activeFrame,
}: {
  player: Bowler;
  nameId: string;
  activeFrame: number | null;
}) {
  const { t } = useTranslation();
  const { total, totals } = scorecard(player.frames);
  return (
    <span className="bowl-player" data-current={activeFrame !== null}>
      <span className="bowl-name" id={nameId}>
        <span>
          <i style={{ background: player.color }} />
          {player.name}
        </span>
        {activeFrame !== null && <small>{t("trainingMiniGolf.yourTurn")}</small>}
        <strong>{total}</strong>
      </span>
      <span className="bowl-frames">
        {player.frames.map((rolls, i) => (
          <span className="bowl-cell" key={i} data-active={i === activeFrame}>
            <Marks frame={rolls} final={i === player.frames.length - 1} />
            <span data-hundreds={(totals[i] ?? 0) >= 100}>{totals[i]}</span>
          </span>
        ))}
      </span>
    </span>
  );
});

export function Scores({
  game,
  mask,
  play,
  onCard,
}: {
  game: Game;
  mask: number;
  play: Play | null;
  onCard: () => void;
}) {
  const { t } = useTranslation();
  const turn = play?.start ?? game;
  const frame = frameOf(turn);
  const scoreId = useId();
  const layout = {
    "--players": game.players.length,
    "--regular-frames": turn.lanes.length - 1,
  } as CSSProperties;
  const bonus = finalFrame(turn) && (frame[0]?.mark === "X" || frame[1]?.mark === "/");
  return (
    <>
      <div className="bowl-players" data-rolling={!!play}>
        <img src="/bowling/logo.webp" alt={t("trainingBowling.title")} />
        <div className="bowl-brand">
          <Logo />
        </div>
        <button
          type="button"
          className="bowl-list"
          style={layout}
          aria-label={t("trainingBowling.scorecard")}
          aria-describedby={game.players.map((_, i) => scoreId + i).join(" ")}
          aria-haspopup="dialog"
          onClick={onCard}
        >
          <span className="bowl-numbers">
            {turn.lanes.map((_, index) => (
              <span key={index} data-current={index === turn.frame}>
                {index + 1}
              </span>
            ))}
          </span>
          {game.players.map((player, index) => (
            <PlayerRow
              key={player.id}
              player={player}
              nameId={scoreId + index}
              activeFrame={index === turn.current ? turn.frame : null}
            />
          ))}
        </button>
      </div>
      <aside className="bowl-frame">
        <span>
          {t("trainingBowling.frame", { index: turn.frame + 1, length: turn.lanes.length })}
        </span>
        <strong>
          {bonus
            ? t("trainingBowling.bonus")
            : t("trainingBowling.ball", { count: Math.min(3, frame.length + 1) })}
        </strong>
        <svg
          viewBox="0 0 94 82"
          role="img"
          aria-label={t("trainingBowling.left", { count: count(mask) })}
        >
          {pins.map((pin) => (
            <circle
              key={pin.id}
              cx={47 + pin.x * 78}
              cy={70 + pin.z * 73}
              r="8"
              fill={pin.bit & mask ? "#fffbe6" : "#ffffff25"}
              stroke={pin.bit & mask ? "#f8c451" : "#ffffff32"}
              strokeWidth="1.6"
            />
          ))}
        </svg>
      </aside>
    </>
  );
}

export function Feedback({ play, revealed }: { play: Play; revealed: boolean }) {
  const { t } = useTranslation();
  const { roll, flight, start } = play;
  const { shot, fallen, mark } = roll;
  const all = playerOf(start).frames.flat();
  const strikes =
    mark !== "X"
      ? ""
      : all.at(-1)?.mark !== "X"
        ? "strike"
        : all.at(-2)?.mark !== "X"
          ? "double"
          : "turkey";
  const call = strikes
    ? t("trainingBowling." + strikes)
    : mark === "/"
      ? t("trainingBowling.spare")
      : flight.line.miss
        ? t("trainingMiniGolf.miss")
        : flight.line.gutter
          ? t("trainingBowling.gutter")
          : fallen
            ? t("trainingBowling.pins", { count: fallen })
            : t("trainingBowling.empty");
  return (
    <div className="bowl-feedback" role="status" data-big={!roll.after}>
      {play.replay && (
        <small>
          <RotateCcw size={15} aria-hidden /> {t("trainingBowling.replay")} ·{" "}
          {playerOf(start).name}
        </small>
      )}
      {revealed && <strong>{call}</strong>}
      {!flight.line.miss && (
        <span>
          {shot.label} ·{" "}
          {t("trainingBowling.power", { power: Math.round(flight.line.power * 100) })}
          {shot.estimated ? " · " + t("trainingBowling.estimate") : ""}
        </span>
      )}
    </div>
  );
}

export function Card({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel className="bowl-card" title={t("trainingBowling.scorecard")} onClose={onClose}>
      <p>{t("trainingBowling.cardHint")}</p>
      {standings(game).map(({ player, index, total, totals }) => (
        <section key={player.id}>
          <h3>
            <span>
              <i style={{ background: player.color }} />
              {player.name}
            </span>
            <b>{total}</b>
          </h3>
          <div className="bowl-cells" data-length={game.lanes.length}>
            {player.frames.map((frame, i) => (
              <div
                key={i}
                data-active={!game.complete && index === game.current && i === game.frame}
              >
                <small>{i + 1}</small>
                <Marks frame={frame} final={i === game.lanes.length - 1} />
                <strong>{totals[i] ?? " "}</strong>
              </div>
            ))}
          </div>
        </section>
      ))}
    </Panel>
  );
}

interface ResultProps {
  game: Game;
  onRestart: () => void;
  onMenu: () => void;
  onCard: () => void;
  onReplay?: () => void;
  onEdit?: () => void;
}
export function Results({ game, onRestart, onMenu, onCard, onReplay, onEdit }: ResultProps) {
  const { t } = useTranslation();
  const order = standings(game);
  const [first, second] = order;
  const focus = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => focus.current?.focus({ preventScroll: true }), []);
  const tied = second?.total === first.total;
  return (
    <div className="bowl-results">
      <section>
        <Trophy aria-hidden size={37} color="#ffce55" />
        <h2>
          {tied
            ? t("trainingBowling.tied")
            : first.total === game.lanes.length * 30
              ? t("trainingBowling.perfect")
              : second
                ? t("trainingLastOrders.winner", { player: first.player.name })
                : t("trainingBowling.complete")}
        </h2>
        <strong>{first.total}</strong>
        <span>{t("trainingBowling.points")}</span>
        {order.map(({ rank, player, total, strikes, spares }) => (
          <div className="bowl-rank" key={player.id}>
            <b>{rank}.</b>
            <span>
              <i style={{ background: player.color }} />
              {player.name}
            </span>
            <small>
              {strikes} × X · {spares} × /
            </small>
            <b>{total}</b>
          </div>
        ))}
        <div className="bowl-links">
          <button type="button" onClick={onCard}>
            <ListOrdered aria-hidden size={19} />
            {t("trainingBowling.scorecard")}
          </button>
          {onReplay && (
            <button type="button" onClick={onReplay}>
              <RotateCcw aria-hidden size={16} />
              {t("trainingBowling.replay")}
            </button>
          )}
          {onEdit && (
            <button type="button" onClick={onEdit}>
              {t("trainingLastOrders.correctDart")}
            </button>
          )}
        </div>
        <button ref={focus} type="button" className="pill bowl-again" onClick={onRestart}>
          {t("trainingLastOrders.playAgain")}
        </button>
        <button className="ghost-pill" type="button" onClick={onMenu}>
          {t("trainingLastOrders.menu")}
        </button>
      </section>
    </div>
  );
}

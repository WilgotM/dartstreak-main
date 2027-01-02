import { isTV } from "@/tv";
import { useEffect, useState } from "react";
import { ArrowRight, RotateCcw, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DARTBOT_THROW_INTERVAL_MS } from "@/lib/dartbotTiming";
import { getDartbotLevel, simulateDartbotBull } from "@/lib/trainingDartbot";
import type { DartboardClickPoint } from "@/components/training/DartboardSvg";
import { useBoard } from "@/features/scoring/useBoard";
import PartyBoard from "@/features/party/PartyBoard";
import type { PartyGame, PartyPlayer } from "@/features/party/usePartyPlayers";

const tieToleranceMm = 1;

interface BullDeciderProps {
  playoff?: boolean;
  game: PartyGame;
  players: PartyPlayer[];
  onStart: (ranked: PartyPlayer[]) => void;
}

export default function BullDecider({
  game,
  playoff,
  players: roster,
  onStart,
}: BullDeciderProps) {
  const { t, i18n } = useTranslation();
  const [throws, setThrows] = useState<DartboardClickPoint[]>([]);
  const [waiting, setWaiting] = useState(false);
  const [needsPoint, setNeedsPoint] = useState(false);
  const [finalists, setFinalists] = useState<PartyPlayer[]>();
  const players = finalists ?? roster;
  const current = players[throws.length];
  const botLevel = current?.botLevelId;
  const { automatic } = useBoard({
    enabled: !!current && !botLevel && !waiting && !needsPoint,
    onDart: ({ point }) => {
      setWaiting(true);
      if (!point) {
        if (!isTV) setNeedsPoint(true);
        return;
      }
      setThrows([...throws, point]);
    },
    onClear: () => setWaiting(false),
  });
  useEffect(() => {
    if (!automatic) {
      setWaiting(false);
      setNeedsPoint(false);
    }
  }, [automatic]);
  const prefix =
    (game === "trainingGolf" ? "trainingRedZone" : game) + ".bullDecider.";
  const marks = throws.map((point, index) => ({
    ...point,
    player: players[index],
    color: players[index].color,
    label: String(index + 1),
  }));
  const ranking = [...marks].sort((a, b) => a.distance - b.distance);
  const leaders = current
    ? []
    : ranking.filter(
        (mark) => mark.distance - ranking[0].distance <= tieToleranceMm,
      );
  const tied = leaders.length > 1;

  useEffect(() => {
    if (!botLevel || waiting) return;
    const timeout = window.setTimeout(() => {
      const dart = simulateDartbotBull(getDartbotLevel(botLevel));
      setThrows((previous) => [...previous, dart]);
    }, DARTBOT_THROW_INTERVAL_MS);
    return () => window.clearTimeout(timeout);
  }, [botLevel, waiting]);

  const rewind = (count: number) => {
    setWaiting(false);
    setNeedsPoint(false);
    setThrows(throws.slice(0, count));
  };
  const lastHuman = players[throws.length - 1]?.botLevelId
    ? throws.length - 2
    : throws.length - 1;

  return (
    <section className="party-bull">
      <div className="party-bull-heading">
        <h2>
          {playoff
            ? t("trainingGolf.extra")
            : game === "trainingGolf"
              ? t("trainingGolf.order")
              : t(prefix + "title")}
        </h2>
        <p>{playoff ? t("trainingGolf.bull") : t(prefix + "subtitle")}</p>
      </div>
      <div className="party-bull-face">
        <PartyBoard
          markers={marks}
          onThrow={
            current && !botLevel && (!automatic || needsPoint)
              ? (point) => {
                  setThrows([...throws, point]);
                  setNeedsPoint(false);
                }
              : undefined
          }
        />
      </div>
      <div className="party-bull-control">
        <div className="party-bull-status" role="status">
          {waiting && !needsPoint ? (
            <h3>{t("scoring.takeout")}</h3>
          ) : current ? (
            <>
              <h3>
                <span
                  className="party-dot"
                  style={{ backgroundColor: current.color }}
                />
                {t(prefix + "currentThrow", { player: current.name })}
              </h3>
              <p>
                {botLevel
                  ? t("trainingDartbot.throwing")
                  : automatic && !needsPoint
                    ? t("scoring.bull")
                    : t("party.boardHint")}
              </p>
            </>
          ) : (
            <h3 className="party-bull-result">
              {tied
                ? playoff
                  ? t("trainingGolf.tied")
                  : t(prefix + "tie", {
                      players: leaders
                        .map((mark) => mark.player.name)
                        .join(", "),
                    })
                : t(playoff ? "trainingGolf.closest" : prefix + "winner", {
                    player: ranking[0].player.name,
                  })}
            </h3>
          )}
        </div>

        <div className="party-bull-actions">
          {!current && !waiting && (
            <button
              type="button"
              className="pill"
              autoFocus={isTV && game === "trainingGolf"}
              onClick={
                tied
                  ? () => {
                      if (playoff)
                        setFinalists(leaders.map((mark) => mark.player));
                      rewind(0);
                    }
                  : () => onStart(ranking.map((mark) => mark.player))
              }
            >
              {tied
                ? t(prefix + "rethrow")
                : playoff
                  ? t("trainingGolf.next")
                  : game === "trainingRedZone" || game === "trainingGolf"
                    ? t("trainingRedZone.bullDecider.startGame")
                    : t("trainingTicTacToe.bullDecider.start")}
              {tied ? (
                <RotateCcw size={18} aria-hidden />
              ) : (
                <ArrowRight size={18} aria-hidden />
              )}
            </button>
          )}
          <div>
            <button
              type="button"
              className="party-tool"
              disabled={!throws.length}
              onClick={() => rewind(lastHuman)}
            >
              <Undo2 aria-hidden />
              {t("trainingRedZone.actions.undo")}
            </button>
            {!tied && (
              <button
                type="button"
                className="party-tool"
                disabled={!throws.length}
                onClick={() => rewind(0)}
              >
                <RotateCcw aria-hidden />
                {t(prefix + "rethrow")}
              </button>
            )}
          </div>
        </div>

        <div className="party-bull-ranking">
          <p>
            {t(prefix + "registered", {
              count: throws.length,
              total: players.length,
            })}
          </p>
          <ol>
            {ranking.map((mark) => (
              <li key={mark.player.id}>
                <span
                  className="party-marker"
                  style={{ backgroundColor: mark.color }}
                >
                  {mark.label}
                </span>
                <strong>{mark.player.name}</strong>
                <span>
                  {t(prefix + "distance", {
                    distance: mark.distance.toLocaleString(i18n.language, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    }),
                  })}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

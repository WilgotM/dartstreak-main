import { useEffect, useState } from "react";
import { Check, ChevronDown, Heart, RotateCcw, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import DartbotBoard3D from "@/components/training/DartbotBoard3D";
import DartbotScores from "@/components/training/DartbotScores";
import { useBoard } from "@/features/scoring/useBoard";
import BullDecider from "@/features/party/BullDecider";
import PartyBoard from "@/features/party/PartyBoard";
import PartyPage from "@/features/party/PartyPage";
import PartySetup from "@/features/party/PartySetup";
import usePartyPlayers from "@/features/party/usePartyPlayers";
import {
  livesOptions,
  nextExpansion,
  nextPlayer,
  recordVisit,
  startRedZone,
  undoVisit,
  type DangerDart,
  type Lives,
  type RedZoneGame,
  type ZoneMode,
} from "@/features/party/redZone";
import {
  DARTBOT_THROW_INTERVAL_MS,
  DARTBOT_TURN_PAUSE_MS,
} from "@/lib/dartbotTiming";
import {
  chooseRedZoneDartbotAim,
  dartbotTurnForm,
  getDartbotLevel,
  isRedZoneDanger,
  simulateDartbotThrow,
} from "@/lib/trainingDartbot";
import "@/features/party/redZone.css";

const modes = ["random", "expanding"] as const;
const modeKey = (mode: ZoneMode) => `trainingRedZone.setup.mode.${mode}`;
const livesKey = (lives: Lives) => `trainingRedZone.setup.lives.${lives}`;
const darts = [1, 2, 3] as const;

export default function TrainingRedZone() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingRedZone");
  const [mode, setMode] = useState<ZoneMode>("random");
  const [lives, setLives] = useState<Lives>(livesOptions[0]);
  const [bull, setBull] = useState(false);
  const [game, setGame] = useState<RedZoneGame | null>(null);
  const restart = () => setGame(startRedZone(game.players, mode, lives));

  return (
    <PartyPage
      finished={!!game?.winners}
      game={setup.game}
      stage={game ? "match" : bull ? "bull" : "setup"}
      onBack={() => {
        setBull(false);
        setGame(null);
      }}
      actions={
        game && [
          {
            label: t("trainingRedZone.actions.newGame"),
            icon: RotateCcw,
            onClick: restart,
          },
        ]
      }
      rules={
        <ol>
          {[1, 2, 3, 4].map((number) => {
            const key = `trainingRedZone.rules.${mode}.r${number}`;
            return <li key={key}>{t(key)}</li>;
          })}
        </ol>
      }
    >
      {game ? (
        <Survival game={game} onChange={setGame} onRestart={restart} />
      ) : bull ? (
        <BullDecider
          game={setup.game}
          players={setup.players}
          onStart={(ranked) => {
            setBull(false);
            setGame(startRedZone(ranked, mode, lives));
          }}
        />
      ) : (
        <PartySetup
          setup={setup}
          onStart={() => setBull(true)}
          illustration={
            <PartyBoard
              danger={mode === "expanding" ? [5, 20, 1] : [1, 15, 8]}
            />
          }
        >
          <div className="party-field">
            <h2>{t("trainingRedZone.setup.modeLabel")}</h2>
            <div
              className="party-segments"
              role="group"
              aria-label={t("trainingRedZone.setup.modeLabel")}
            >
              {modes.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={mode === option}
                  onClick={() => setMode(option)}
                >
                  {t(modeKey(option) + ".label")}
                </button>
              ))}
            </div>
            <p>{t(modeKey(mode) + ".description")}</p>
          </div>
          <div className="party-field">
            <div className="party-label">
              <h2>{t("trainingRedZone.setup.livesLabel")}</h2>
              <span>{t("trainingRedZone.setup.livesSubtitle")}</span>
            </div>
            <div
              className="party-segments rz-lives"
              role="group"
              aria-label={t("trainingRedZone.setup.livesLabel")}
            >
              {livesOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-label={t(livesKey(option))}
                  title={t(livesKey(option))}
                  aria-pressed={lives === option}
                  onClick={() => setLives(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </PartySetup>
      )}
    </PartyPage>
  );
}

function Survival({
  game,
  onChange,
  onRestart,
}: {
  game: RedZoneGame;
  onChange: (game: RedZoneGame) => void;
  onRestart: () => void;
}) {
  const { t } = useTranslation();
  const { players, mode, round, danger, history, entries, winners, botTurn } =
    game;
  const current = nextPlayer(game);
  const bot = players.find((player) => player.botLevelId);
  const botLevel = current?.botLevelId;
  const dangerSet = new Set(danger);
  const turnDarts = botLevel ? (botTurn?.darts ?? []) : game.boardDarts;
  const hit = turnDarts.findIndex((dart) => isRedZoneDanger(dart, dangerSet));
  const finished = hit !== -1 || turnDarts.length === 3;
  const beforeLast = game.boardDarts.length
    ? { ...game, boardDarts: game.boardDarts.slice(0, -1) }
    : undoVisit(game);
  const { automatic } = useBoard({
    enabled: !!current && !botLevel && !winners && !finished,
    onDart: (dart) =>
      onChange({ ...game, boardDarts: [...game.boardDarts, dart] }),
    onClear: () => {
      if (!botLevel && finished) {
        onChange(recordVisit(game, hit === -1 ? null : darts[hit]));
      }
    },
  });
  const nameOf = (id: string) =>
    players.find((player) => player.id === id).name;
  const newSectors = mode === "expanding" ? nextExpansion(round) : [];
  const lastBotDarts =
    entries.find((entry) => entry.darts)?.darts ??
    history[0]?.entries.find((entry) => entry.darts)?.darts;

  useEffect(() => {
    if (!botLevel || winners) return;
    const timeout = window.setTimeout(
      () => {
        if (finished) {
          onChange(recordVisit(game, hit === -1 ? null : darts[hit]));
          return;
        }
        const form = botTurn?.form ?? dartbotTurnForm();
        const aim = chooseRedZoneDartbotAim(new Set(danger));
        const dart = simulateDartbotThrow(
          getDartbotLevel(botLevel),
          aim,
          Math.random,
          form,
        );
        onChange({
          ...game,
          botTurn: { form, darts: [...(botTurn?.darts ?? []), dart] },
        });
      },
      finished ? DARTBOT_TURN_PAUSE_MS : DARTBOT_THROW_INTERVAL_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [botLevel, botTurn, danger, finished, game, hit, onChange, winners]);

  const record = (dart: DangerDart) => onChange(recordVisit(game, dart));
  const next =
    danger.length === 20
      ? t("trainingRedZone.throw.bull")
      : mode === "expanding"
        ? newSectors.join(", ")
        : t("trainingRedZone.status.nextRandomCount", { count: 1 });

  return (
    <div className="rz-game">
      <section className="rz-heading">
        <div>
          <p>{t("trainingRedZone.status.round", { round })}</p>
          <span>{t(modeKey(mode) + ".label")}</span>
          <button
            type="button"
            className="party-tool"
            disabled={beforeLast === game}
            onClick={() => onChange(beforeLast)}
          >
            <Undo2 aria-hidden />
            {t("trainingRedZone.actions.undo")}
          </button>
        </div>
        <h2 role="status">
          {winners ? (
            winners.length === 1 ? (
              t("trainingRedZone.result.winner", { player: nameOf(winners[0]) })
            ) : (
              t("party.draw")
            )
          ) : (
            <>
              <span
                className="party-dot"
                style={{ backgroundColor: current.color }}
              />
              {t("trainingRedZone.status.currentThrow", {
                player: current.name,
              })}
            </>
          )}
        </h2>
      </section>

      <div className="rz-face">
        {bot ? (
          <DartbotBoard3D
            level={getDartbotLevel(bot.botLevelId)}
            color={bot.color}
            dangerNumbers={dangerSet}
            framed={false}
            active={Boolean(botLevel)}
            showScores={false}
            darts={botLevel ? (botTurn?.darts ?? []) : (lastBotDarts ?? [])}
          />
        ) : (
          <PartyBoard danger={danger} />
        )}
        <dl className="rz-numbers">
          <div>
            <dt>{t("trainingRedZone.status.dangerNumbers")}</dt>
            <dd>
              {danger.map((number) => (
                <span
                  key={number}
                  data-new={!history[0]?.danger.includes(number)}
                >
                  {number}
                </span>
              ))}
            </dd>
          </div>
          {!winners && (
            <div>
              <dt>{t("trainingRedZone.status.nextExpansion")}</dt>
              <dd>{next}</dd>
            </div>
          )}
        </dl>
      </div>

      <section className="rz-controls">
        {winners ? (
          <>
            {winners.length > 1 && (
              <p>
                {winners.map(nameOf).join(", ")} ·{" "}
                {t("trainingRedZone.result.draw")}
              </p>
            )}
            <button type="button" className="pill" onClick={onRestart}>
              <RotateCcw size={18} aria-hidden />
              {t("trainingRedZone.result.playAgain")}
            </button>
          </>
        ) : botLevel || automatic ? (
          <div className="rz-bot-turn" aria-live="polite">
            <DartbotScores darts={turnDarts} />
            {!botLevel && finished && <p>{t("scoring.takeout")}</p>}
            {finished && (
              <p>
                {hit === -1
                  ? t("trainingDartbot.safeTurn")
                  : t(
                      turnDarts[hit].score === 0
                        ? "trainingDartbot.missedBoard"
                        : "trainingDartbot.hitDanger",
                      { index: hit + 1 },
                    )}
              </p>
            )}
          </div>
        ) : (
          <>
            {turnDarts.length > 0 && <DartbotScores darts={turnDarts} />}
            <button type="button" className="pill" onClick={() => record(null)}>
              <Check aria-hidden size={20} />
              {t("trainingRedZone.throw.safe")}
            </button>
            <p>{t("party.hitPrompt")}</p>
            <div className="rz-danger-buttons">
              {darts.map((index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => record(index)}
                  aria-label={`${t("trainingRedZone.throw.danger")} ${index}`}
                >
                  {t("trainingDartbot.dart", { index })}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="rz-players">
        <h3>
          {t("trainingRedZone.status.alivePlayers", {
            count: players.filter((player) => player.lives > 0).length,
          })}
        </h3>
        <ol>
          {players.map((player) => {
            const entry = entries.find((visit) => visit.playerId === player.id);
            return (
              <li
                key={player.id}
                aria-current={current === player || undefined}
              >
                <span
                  className="party-dot"
                  style={{ backgroundColor: player.color }}
                />
                <strong>{player.name}</strong>
                {player.lives > 0 && (
                  <span
                    className="rz-hearts"
                    role="img"
                    aria-label={t("party.livesLeft", {
                      left: player.lives,
                      total: game.startingLives,
                    })}
                  >
                    {Array.from({ length: game.startingLives }, (_, i) => (
                      <Heart
                        key={i}
                        size={14}
                        fill={i < player.lives ? "currentColor" : "none"}
                        aria-hidden
                      />
                    ))}
                  </span>
                )}
                <span className="rz-state">
                  {player.outIn
                    ? t("trainingRedZone.players.eliminatedRound", {
                        round: player.outIn,
                      })
                    : entry
                      ? entry.hit
                        ? t("party.lifeLost")
                        : t("trainingRedZone.throw.safe")
                      : t("trainingRedZone.players.alive")}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="rz-history">
        <h3>{t("trainingRedZone.history.title")}</h3>
        {!history.length && !winners && (
          <p>{t("trainingRedZone.history.none")}</p>
        )}
        {(winners ? [game, ...history] : history).map((log) => {
          const out = players.filter((player) => player.outIn === log.round);
          return (
            <details key={log.round}>
              <summary>
                <strong>
                  {t("trainingRedZone.history.round", { round: log.round })}
                </strong>
                <span>
                  {out.length
                    ? `${t("trainingRedZone.history.eliminated")} · ${out.map((p) => p.name).join(", ")}`
                    : t("trainingRedZone.history.allSafe")}
                </span>
                <ChevronDown aria-hidden size={16} />
              </summary>
              <p>
                {t("trainingRedZone.status.dangerNumbers")} ·{" "}
                {log.danger.join(", ")}
              </p>
              <ul>
                {log.entries.map((entry) => (
                  <li key={entry.playerId}>
                    <strong>{nameOf(entry.playerId)}</strong>
                    <span>
                      {entry.hit
                        ? `${t("trainingRedZone.throw.danger")} ${entry.hit}`
                        : t("trainingRedZone.throw.safe")}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </section>
    </div>
  );
}

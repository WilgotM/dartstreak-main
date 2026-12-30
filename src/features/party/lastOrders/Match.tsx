import { MatchMenu } from "../MatchMenu";
import { useTVBack } from "../useTVBack";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import EntryPanel from "./EntryPanel";
import { DARTBOT_THROW_INTERVAL_MS, DARTBOT_TURN_PAUSE_MS } from "@/lib/dartbotTiming";
import { dartbotTurnForm, getDartbotLevel, simulateDartbotThrow } from "@/lib/trainingDartbot";
import type { PadDart } from "@/lib/padDart";
import type { PartyPlayer } from "../usePartyPlayers";
import { Panel } from "./Panel";
import { DartSlots, Scoreboard } from "./Scoreboard";
import { ResultBanner } from "./Banners";
import {
  chooseLastOrdersAim,
  correctDart,
  glassSize,
  nextTurn,
  perfectMin,
  startLastOrders,
  throwDart,
  turnComplete,
  winner,
  type BarMode,
  type LastOrdersGame,
} from "./game";
import useBarAudio from "./useBarAudio";
import useMatchBoard from "./useMatchBoard";
import useMatchScreen from "../useMatchScreen";

interface MatchProps {
  players: PartyPlayer[];
  mode: BarMode;
  paused: boolean;
  demo: boolean;
  tools: React.ReactNode;
  onRestart: () => void;
  onMenu: () => void;
}

type Overlay =
  | "board"
  | "correct"
  | "menu"
  | "reset"
  | "early"
  | { index: number; previous?: boolean }
  | null;

function manualHit(dart: PadDart) {
  const isDouble = dart.kind === "D" || dart.kind === "DB";
  const segment =
    dart.kind === "M" ? null : dart.score / (dart.kind === "T" ? 3 : isDouble ? 2 : 1);
  return { ...dart, segment, isDouble };
}

export default function Match({ players, mode, paused, demo, tools, onRestart, onMenu }: MatchProps) {
  const { t } = useTranslation();
  const [game, setGame] = useState(() => startLastOrders(players, mode));
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const blocked = paused || overlay !== null;
  const [reveal, setReveal] = useState<LastOrdersGame | null>(
    game.event?.name === "kegExplosion" ? game : null,
  );
  const { music, effects, setMusic, setEffects, cue } = useBarAudio();
  const player = game.players[game.current];
  const botLevel = player.botLevelId;
  const won = !!winner(game);
  const done = turnComplete(game);
  const locked = blocked || menuOpen;
  const entry = typeof overlay === "object" ? overlay : null;
  useMatchScreen(!won);
  const form = useRef(1);
  const openingEvent = useRef(game.event?.name);

  useEffect(() => {
    if (openingEvent.current === "kegExplosion") cue("keg");
    if (openingEvent.current === "frozenGlass") cue("ice");
    if (openingEvent.current === "hotPotato") cue("fuse");
    openingEvent.current = undefined;
  }, [cue]);

  const commit = useCallback(
    (next: LastOrdersGame) => {
      const dart = next.darts.at(-1);
      const explosion = next.event?.name === "kegExplosion" && next.event !== game.event;
      if (winner(next)) cue("winner");
      else if (explosion || dart?.burst) cue("keg");
      else if (dart?.total > glassSize) cue("spill");
      else if (dart?.total >= perfectMin) cue("clink");
      else if (dart?.stolen) cue("steal");
      else if (dart?.added < 0) cue("miss");
      else if (dart?.event === "frozenGlass" && !dart.added) cue("ice");
      else if (dart) cue("pour", dart.added);
      else cue("bell");
      if (next.event?.name === "hotPotato" && next.event !== game.event) cue("fuse");
      if (next.event?.name === "frozenGlass" && game.event?.name !== "frozenGlass") cue("ice");
      // Keep a finish on screen through a quick takeout. A new dart always
      // replaces the announcement immediately, even in a batch of board hits.
      if (dart || explosion || winner(next)) setReveal(next);
      setGame(next);
    },
    [cue, game.event],
  );

  const board = useMatchBoard(game, commit, {
    locked,
    demo,
    correcting:
      overlay === "correct" ||
      (!!entry && (entry.previous || entry.index < game.darts.length)),
  });
  const { automatic, waiting, canAdvance, problem } = board;

  useEffect(() => {
    if (locked || won || (!botLevel && !(demo && done))) return;
    const timeout = window.setTimeout(
      () => {
        if (done) return commit(nextTurn(game));
        if (!game.darts.length) form.current = dartbotTurnForm();
        const dart = simulateDartbotThrow(
          getDartbotLevel(botLevel),
          chooseLastOrdersAim(game),
          Math.random,
          form.current,
        );
        commit(throwDart(game, dart));
      },
      done ? DARTBOT_TURN_PAUSE_MS : DARTBOT_THROW_INTERVAL_MS,
    );
    return () => clearTimeout(timeout);
  }, [botLevel, commit, game, done, locked, won, demo]);

  useEffect(() => {
    if (!reveal) return;
    const timer = window.setTimeout(() => setReveal(null), 2050);
    return () => clearTimeout(timer);
  }, [reveal]);

  const close = () => setOverlay(null);
  const advance = () => {
    commit(nextTurn(game));
    close();
  };
  const undo = () => {
    if (game.previous) setGame(game.previous);
    setReveal(null);
    board.cancelTakeout();
    close();
  };
  const record = (index: number, dart: PadDart) => {
    const hit = manualHit(dart);
    if (entry?.previous && game.previousTurn) {
      const corrected = correctDart(game.previousTurn, index, hit);
      setReveal(corrected);
      commit(nextTurn(corrected));
      close();
      return;
    }
    const editing = index < game.darts.length;
    const next = board.afterEntry(
      editing ? correctDart(game, index, hit) : throwDart(game, hit),
    );
    commit(next);
    if (editing || automatic || demo || turnComplete(next)) close();
    else setOverlay({ index: next.darts.length });
  };

  const selectDart = (index: number) => setOverlay({ index });
  const onSelect = isTV || botLevel || board.blocked ? undefined : selectDart;
  const selectPrevious = (index: number) => setOverlay({ index, previous: true });
  const announcement = won ? game : reveal;
  useTVBack(won ? onMenu : null);
  const correction = (
    <button type="button" className="lo-correct" disabled={!game.previous} onClick={() => setOverlay("correct")}>
      {t("trainingLastOrders.correctDart")}
    </button>
  );
  const options = (
    <>
      <button type="button" aria-pressed={music} onClick={() => setMusic(!music)}>
        {t("trainingLastOrders.music")}:{" "}
        {t(music ? "trainingLastOrders.on" : "trainingLastOrders.off")}
      </button>
      <button type="button" aria-pressed={effects} onClick={() => setEffects(!effects)}>
        {t("trainingLastOrders.effects")}:{" "}
        {t(effects ? "trainingLastOrders.on" : "trainingLastOrders.off")}
      </button>
      {board.configured && !demo && (
        <button
          type="button"
          className="lo-board-btn"
          data-connection={automatic ? (problem ? "idle" : "live") : undefined}
          onClick={() => setOverlay("board")}
        >
          {t("trainingLastOrders.board")}
        </button>
      )}
      <button type="button" onClick={() => setOverlay("reset")}>
        {t("trainingLastOrders.reset")}
      </button>
    </>
  );

  return (
    <div className="lo-match" data-tv-playing={!won} style={{ "--active": player.color } as React.CSSProperties}>
      <Scoreboard
        game={game}
        waiting={waiting}
        reveal={game === reveal}
        onSelect={onSelect}
        notice={
          problem && (
            <div className="lo-offline" role="status">
              <strong>
                {board.missing
                  ? t("trainingLastOrders.unread", { index: game.darts.length + 1 })
                  : t("scoring." + problem)}
              </strong>
              {problem === "stopped" && <span>{t("scoring.stoppedHelp")}</span>}
              {problem === "offline" && <span>{t("scoring.help")}</span>}
              {board.missing && <span>{t("trainingLastOrders.unreadHint")}</span>}
              <div>
                {problem === "unknown" && !done && onSelect && (
                  <button type="button" onClick={() => onSelect(game.darts.length)}>
                    {t("trainingLastOrders.missing")}
                  </button>
                )}
                {isTV ? (
                <button type="button" className="pill" onClick={() => setOverlay("board")}>
                  {t("trainingLastOrders.board")}
                </button>
              ) : (
                <button type="button" onClick={board.toggleManual}>
                  {t("scoring.disconnect")}
                </button>
              )}
              </div>
            </div>
          )
        }
      />
      {announcement && (
        <ResultBanner key={announcement.seed} game={announcement} onRestart={onRestart} />
      )}

      <div className="lo-dock">
        {won ? (
          <button type="button" className="lo-action" onClick={onMenu}>
            {t("trainingLastOrders.menu")}
          </button>
        ) : (
          <MatchMenu
            onExit={() => setOverlay("menu")}
            disabled={blocked}
            onOpenChange={setMenuOpen}
          >
            {!(done && canAdvance) && (
              <button type="button" disabled={!canAdvance} onClick={() => setOverlay("early")}>
                {t("trainingLastOrders.nextPlayer")}
              </button>
            )}
            {correction}
            {tools}
            {options}
          </MatchMenu>
        )}
        <div className="lo-controls" role="group" aria-label={t("trainingLastOrders.controls")}>
          <div className="lo-score-action">
            {demo && !won && (
              <button
                type="button"
                className="lo-log lo-demo"
                aria-disabled={!!botLevel || done}
                autoFocus
                onClick={() => {
                  if (locked || botLevel || done) return;
                  const dart = simulateDartbotThrow(
                    getDartbotLevel(15),
                    chooseLastOrdersAim(game),
                  );
                  commit(throwDart(game, dart));
                }}
              >
                {botLevel ? (
                  t("trainingDartbot.throwing")
                ) : done ? (
                  t("trainingLastOrders.demoClear")
                ) : (
                  <>
                    {t("trainingLastOrders.demoThrow")}{" "}
                    <kbd>{t("trainingLastOrders.space")}</kbd>
                  </>
                )}
              </button>
            )}
            {!demo && !automatic && !won && !botLevel && !done && (
              <button
                type="button"
                className="lo-log"
                onClick={() => selectDart(game.darts.length)}
              >
                {t("trainingLastOrders.manual")}
              </button>
            )}
            {botLevel && !won && !demo && (
              <span role="status">{t("trainingDartbot.throwing")}</span>
            )}
            {automatic && !botLevel && !won && !problem && (
              <span className="lo-live" role="status">
                <b>{t("scoring.name")}</b>
                <span>
                  {waiting || done
                    ? player.name
                    : t("trainingLastOrders.active", {
                        player: player.name,
                        index: game.darts.length + 1,
                      })}
                </span>
              </span>
            )}
          </div>
          {done && canAdvance && (
            <button type="button" data-next="true" onClick={advance}>
              {t("trainingLastOrders.nextPlayer")}
            </button>
          )}
          {won && correction}
        </div>
      </div>
      {entry && (
        <EntryPanel
          game={entry.previous ? game.previousTurn : game}
          index={entry.index}
          previousTurn={entry.previous}
          onSelect={entry.previous ? selectPrevious : selectDart}
          onRecord={record}
          onUndo={undo}
          onClose={close}
        />
      )}
      {overlay === "correct" && (
        <Panel title={t("trainingLastOrders.correctDart")} onClose={close}>
          <p>{t("trainingLastOrders.undoHint")}</p>
          {!botLevel && game.darts.length > 0 && (
            <DartSlots game={game} onSelect={selectDart} correctionsOnly={isTV} />
          )}
          {game.previousTurn && (
            <>
              <p className="lo-prior">
                {t("trainingLastOrders.previousTurn", {
                  player: game.players[game.previousTurn.current].name,
                })}
              </p>
              <DartSlots game={game.previousTurn} onSelect={selectPrevious} correctionsOnly />
            </>
          )}
          <button type="button" className="lo-primary" onClick={undo}>
            {t("dartControls.undo")}
          </button>
        </Panel>
      )}
      {overlay === "board" && isTV && <BoardControls onClose={close} />}
      {overlay === "board" && !isTV && (
        <Panel title={t("trainingLastOrders.board")} onClose={close}>
          <p>{t("trainingLastOrders.boardHelp")}</p>
          {board.configured && (
            <button
              type="button"
              className="lo-primary"
              onClick={() => {
                board.toggleManual();
                close();
              }}
            >
              {t(automatic ? "scoring.manualGame" : "trainingLastOrders.backToBoard")}
            </button>
          )}
        </Panel>
      )}
      {(overlay === "menu" || overlay === "reset" || overlay === "early") && (
        <Panel
          title={t(
            overlay === "menu"
              ? "trainingLastOrders.confirmMenu"
              : overlay === "reset"
                ? "trainingLastOrders.confirmReset"
                : "trainingLastOrders.early",
          )}
          onClose={close}
        >
          <p>
            {t(
              overlay === "early"
                ? "trainingLastOrders.earlyHint"
                : "trainingLastOrders.discard",
            )}
          </p>
          <button
            type="button"
            className="lo-primary"
            onClick={overlay === "menu" ? onMenu : overlay === "reset" ? onRestart : advance}
          >
            {t(
              overlay === "menu"
                ? "trainingLastOrders.endGame"
                : overlay === "reset"
                  ? "trainingLastOrders.reset"
                  : "trainingLastOrders.nextPlayer",
            )}
          </button>
          <button type="button" className="lo-action" onClick={close}>
            {t("common.cancel")}
          </button>
        </Panel>
      )}
    </div>
  );
}

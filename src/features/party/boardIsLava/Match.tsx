import { useTVBack } from "../useTVBack";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  AudioLines,
  ChevronRight,
  Crosshair,
  Menu,
  RefreshCw,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { local } from "@/lib/preferences";
import type { PartyPlayer } from "../usePartyPlayers";
import { currentPlayer, standings, target, visitOver, type Game, type Level } from "./game";
import { Editor, Panel, type Entry } from "./Panels";
import Board from "./Board";
import { Feedback, Handoff, Scores, Slots, Standings, Turn } from "./Scoreboard";
import useLavaMatch from "./useLavaMatch";
import { useMatchSounds, type LavaAudio } from "./useLavaAudio";

interface MatchProps {
  players: PartyPlayer[];
  level: Level;
  order: number[];
  audio: LavaAudio;
  tools: ReactNode;
  paused: boolean;
  practice: boolean;
  onRestart: (practice: boolean) => void;
  onMenu: () => void;
}

type Overlay = Entry | "controls" | "board" | "leave" | "restart" | "early" | "ranks" | null;

function Results({
  game,
  best,
  record,
  onRestart,
  onMenu,
  onEdit,
}: {
  game: Game;
  best: number;
  record: boolean;
  onRestart: () => void;
  onMenu: () => void;
  onEdit?: () => void;
}) {
  const { t } = useTranslation();
  const winners = standings(game).filter((p) => p.rank === 1);
  const solo = game.players.length === 1;
  const winner = winners[0].player;
  const focus = useRef<HTMLButtonElement>(null);
  useEffect(() => focus.current?.focus({ preventScroll: true }), []);
  return (
    <section className="lava-results">
      <div>
        <img src="/board-is-lava/title.webp" alt={t("trainingBoardIsLava.title")} />
        <h1>
          {solo
            ? t("trainingBoardIsLava.gameOver")
            : winners.length > 1
              ? t("trainingBoardIsLava.draw")
              : t("trainingLastOrders.winner", { player: winner.name })}
        </h1>
        <strong>{t("trainingBoardIsLava.points", { count: winner.score })}</strong>
        <p>
          {t("trainingBoardIsLava.round", { round: game.round })} ·{" "}
          {t("trainingBoardIsLava.setup." + game.level)}
        </p>
        {solo && best > 0 && (
          <p className="lava-best">
            {record
              ? t("trainingBoardIsLava.record")
              : t("trainingBoardIsLava.best") + " · " + best}
          </p>
        )}
        <Standings game={game} />
        <div className="lava-result-actions">
          <button type="button" ref={focus} className="pill lava-again" onClick={onRestart}>
            <RefreshCw size={17} aria-hidden />
            {t("trainingLastOrders.playAgain")}
          </button>
          <button type="button" className="ghost-pill" onClick={onMenu}>
            {t("trainingLastOrders.menu")}
          </button>
        </div>
        {onEdit && (
          <button type="button" className="text-action" onClick={onEdit}>
            {t("trainingLastOrders.correctDart")}
          </button>
        )}
      </div>
    </section>
  );
}

export default function Match({
  players,
  level,
  order,
  audio,
  tools,
  paused,
  practice,
  onRestart,
  onMenu,
}: MatchProps) {
  const { t } = useTranslation();
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [selected, setSelected] = useState<number>();
  const close = () => setOverlay(null);
  const locked = paused || overlay !== null;
  const match = useLavaMatch(players, level, order, locked);
  const { game, feedback, manual, missing, problem, waiting, automatic } = match;
  const player = currentPlayer(game);
  const done = visitOver(game);
  const [trial, setTrial] = useState(practice);
  const toolsButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (automatic && document.activeElement === document.body)
      toolsButton.current?.focus({ preventScroll: true });
  }, [automatic]);
  useMatchSounds(audio, game, feedback, locked);

  const highScoreKey = "lava.best." + level;
  const [previousBest] = useState(() => Number(local.get(highScoreKey)) || 0);
  const solo = players.length === 1 && !practice;
  const score = game.players[0].score;
  const saved = useRef(false);
  useEffect(() => {
    // Correcting a final dart can reopen a match or change the record.
    if (!solo || (!saved.current && !game.complete)) return;
    saved.current = game.complete && score > previousBest;
    local.set(highScoreKey, String(saved.current ? score : previousBest));
  }, [game.complete, highScoreKey, previousBest, score, solo]);

  const edit = (index?: number) => {
    setSelected(index);
    setOverlay("edit");
  };
  const enter = () => setOverlay("enter");
  const controls = t("trainingLastOrders.controls");
  const ranks = t("trainingBoardIsLava.standings");
  useTVBack(() => game.complete ? onMenu() : setOverlay("leave"));
  const showMenu = () => setOverlay("controls");
  const next = () => {
    if (done) match.advance();
    else setOverlay("early");
  };
  return (
    <div className="lava-match" data-complete={game.complete} data-automatic={automatic}>
      <Board
        game={game}
        feedback={feedback}
        paused={locked || game.complete}
        manual={manual}
        practice={trial}
        onThrow={match.play}
      />
      {game.complete ? (
        <Results
          game={game}
          onRestart={() => onRestart(trial)}
          onMenu={onMenu}
          onEdit={!isTV && match.canEdit ? () => edit() : undefined}
          record={score > previousBest}
          best={solo ? Math.max(score, previousBest) : 0}
        />
      ) : (
        <>
          <Turn game={game} automatic={automatic} practice={trial} waiting={waiting} />
          <nav className="lava-tools" aria-label={t("trainingLastOrders.gameTools")}>
            {tools}
            <button
              type="button"
              ref={toolsButton}
              className="lava-icon"
              onClick={showMenu}
              aria-label={controls}
              title={controls}
            >
              <Menu aria-hidden />
            </button>
          </nav>
          <Scores game={game} onShow={() => setOverlay("ranks")} />
          <footer className="lava-dock" aria-label={t("trainingBoardIsLava.darts")}>
            <Slots
              game={game}
              manual={manual}
              canEdit={!isTV && match.canEdit}
              enter={enter}
              edit={edit}
            />
            {!player.botLevelId && (!automatic || match.canAdvance) && (
              <div className="lava-commands">
                {!automatic && (
                  <>
                    <button
                      type="button"
                      className="lava-keypad"
                      disabled={!manual}
                      onClick={enter}
                    >
                      {t("trainingLastOrders.manual")}
                    </button>
                    <button
                      type="button"
                      disabled={!manual}
                      onClick={() => match.play(target(0))}
                    >
                      {t("trainingDartbot.miss")}
                    </button>
                  </>
                )}
                <button type="button" disabled={!match.canAdvance} onClick={next}>
                  {t("trainingLastOrders.nextPlayer")}
                  <ChevronRight size={17} aria-hidden />
                </button>
              </div>
            )}
          </footer>

          {feedback ? (
            <Feedback key={game.darts.length} hit={feedback} done={done} />
          ) : missing || problem ? (
            <section className="lava-notice" role="status">
              <strong>
                {missing
                  ? t("trainingLastOrders.unread", { index: game.darts.length + 1 })
                  : t("scoring." + problem)}
              </strong>
              {problem === "stopped" && <p>{t("scoring.stoppedHelp")}</p>}
              {problem === "offline" && <p>{t("scoring.help")}</p>}
              {missing && <p>{t("trainingLastOrders.unreadHint")}</p>}
              {isTV ? (
                <button type="button" className="pill" onClick={() => setOverlay("board")}>
                  {t("trainingLastOrders.board")}
                </button>
              ) : (
                <button
                type="button"
                className="pill"
                onClick={missing ? () => setOverlay("fill") : match.toggleManual}
              >
                {t(missing ? "trainingLastOrders.missing" : "scoring.disconnect")}
              </button>
              )}
            </section>
          ) : waiting ? (
            <Handoff game={game} />
          ) : null}
        </>
      )}

      {overlay === "controls" && (
        <Panel title={controls} onClose={close} className="lava-controls">
          <div className="lava-quick">{tools}</div>
          <button
            type="button"
            aria-pressed={audio.effects}
            onClick={() => audio.setEffects(!audio.effects)}
          >
            {audio.effects ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
            {t("trainingLastOrders.effects")}
            <span>{t(audio.effects ? "trainingLastOrders.on" : "trainingLastOrders.off")}</span>
          </button>
          <button
            type="button"
            aria-pressed={audio.ambience}
            onClick={() => audio.setAmbience(!audio.ambience)}
          >
            <AudioLines aria-hidden />
            {t("trainingBoardIsLava.ambience")}
            <span>
              {t(audio.ambience ? "trainingLastOrders.on" : "trainingLastOrders.off")}
            </span>
          </button>
          <button type="button" onClick={() => setOverlay("ranks")}>
            <Users aria-hidden />
            {ranks}
            <ChevronRight aria-hidden />
          </button>
          {match.configured && (
            <button type="button" onClick={() => setOverlay("board")}>
              <Crosshair aria-hidden />
              {t("trainingLastOrders.board")}
              <ChevronRight aria-hidden />
            </button>
          )}
          <button type="button" onClick={() => setOverlay("restart")}>
            <RefreshCw aria-hidden />
            {t("trainingLastOrders.reset")}
            <ChevronRight aria-hidden />
          </button>
          <button type="button" onClick={() => setOverlay("leave")}>
            <ArrowRight aria-hidden />
            {t("trainingLastOrders.menu")}
            <ChevronRight aria-hidden />
          </button>
        </Panel>
      )}
      {overlay === "board" && isTV && <BoardControls onClose={close} />}
      {overlay === "board" && !isTV && (
        <Panel title={t("trainingLastOrders.board")} onClose={close}>
          <p>{t("trainingLastOrders.boardHelp")}</p>
          {match.configured && (
            <button
              type="button"
              className="pill"
              onClick={() => {
                // Once a practice session connects to real darts, any later
                // manual fallback should log the exact points the player taps.
                setTrial(false);
                match.toggleManual();
                close();
              }}
            >
              {t(automatic ? "scoring.manualGame" : "trainingLastOrders.backToBoard")}
            </button>
          )}
        </Panel>
      )}
      {overlay === "ranks" && (
        <Panel title={ranks} onClose={close}>
          <Standings game={game} />
          <button type="button" className="pill" onClick={close}>
            {t("common.close")}
          </button>
        </Panel>
      )}
      {(overlay === "enter" || overlay === "edit" || overlay === "fill") && (
        <Editor
          game={game}
          mode={overlay}
          selected={selected}
          onClose={close}
          onEntry={(i, dart) => {
            if (overlay === "fill") match.fill(dart);
            else if (overlay === "edit") match.edit(i, dart);
            else match.play(dart);
            close();
          }}
          onUndo={() => {
            match.undo();
            close();
          }}
        />
      )}
      {(overlay === "leave" || overlay === "restart" || overlay === "early") && (
        <Panel
          onClose={close}
          title={t(
            overlay === "early"
              ? "trainingLastOrders.early"
              : overlay === "leave"
                ? "trainingLastOrders.confirmMenu"
                : "trainingLastOrders.confirmReset",
          )}
        >
          <p>
            {t(
              overlay === "early"
                ? "trainingLastOrders.earlyHint"
                : "trainingBoardIsLava.discard",
            )}
          </p>
          <button
            type="button"
            className="pill"
            onClick={() => {
              if (overlay === "leave") onMenu();
              else if (overlay === "restart") onRestart(trial);
              else {
                match.advance();
                close();
              }
            }}
          >
            {t(
              overlay === "early"
                ? "trainingLastOrders.nextPlayer"
                : overlay === "leave"
                  ? "trainingLastOrders.endGame"
                  : "trainingLastOrders.reset",
            )}
          </button>
          <button type="button" className="ghost-pill" onClick={close}>
            {t("common.cancel")}
          </button>
        </Panel>
      )}
    </div>
  );
}

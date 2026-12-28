import { useTVBack } from "../useTVBack";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ListOrdered, Music2, Settings2, Volume2, VolumeX } from "lucide-react";
import { courseOf, playerOf, type Game, type Hole } from "./game";
import { miss } from "./physics";
import { Editor, Panel } from "./Panels";
import { Feedback, Handoff, Results, Scoreboard, Scorecard } from "./Scoreboard";
import useGolfSession, { type GolfSession } from "./useGolfSession";
import useGolfAudio from "./useGolfAudio";

interface MatchProps<H extends Hole> {
  start: () => Game<H>;
  children: (match: GolfSession<H>) => ReactNode;
  variant?: "trainingMiniGolf" | "trainingMiniGolf3d";
  paused: boolean;
  tools: ReactNode;
  onRestart: (finished: boolean) => void;
  onMenu: () => void;
}

type Overlay =
  "board" | "menu" | "reset" | "early" | "settings" | "edit" | "fill" | "card" | null;

export default function GolfMatch<H extends Hole>({
  start,
  tools,
  paused,
  children,
  variant = "trainingMiniGolf",
  onRestart,
  onMenu,
}: MatchProps<H>) {
  const { t } = useTranslation();
  const [overlay, setOverlay] = useState<Overlay>(null);
  const close = () => setOverlay(null);
  const match = useGolfSession(
    start,
    paused || overlay !== null,
    variant === "trainingMiniGolf3d",
  );
  const { game, play, speed, waiting, problem, missing, automatic, onStroke, canAdvance } =
    match;
  const golfer = playerOf(game);
  const course = courseOf(game);
  const world = course.world;
  const night = world === "neon" && !game.complete;
  const { music, setMusic, effects, setEffects } = useGolfAudio(
    play,
    speed,
    golfer.scores[game.hole],
    world,
    game.complete,
    game.hole + "-" + golfer.id,
    variant === "trainingMiniGolf3d",
  );
  useTVBack(() => game.complete ? onMenu() : setOverlay("menu"));
  const onCard = () => setOverlay("card");
  const controls = (
    <>
      <button type="button" aria-pressed={music} onClick={() => setMusic(!music)}>
        <Music2 size={17} aria-hidden />
        {t("trainingLastOrders.music")} ·{" "}
        {t(music ? "trainingLastOrders.on" : "trainingLastOrders.off")}
      </button>
      <button type="button" aria-pressed={effects} onClick={() => setEffects(!effects)}>
        {effects ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
        {t("trainingLastOrders.effects")} ·{" "}
        {t(effects ? "trainingLastOrders.on" : "trainingLastOrders.off")}
      </button>
      {match.configured && (
        <button
          type="button"
          className="mg-connect"
          data-live={automatic && !problem}
          onClick={() => setOverlay("board")}
        >
          {t("trainingLastOrders.board")}
        </button>
      )}
      {!game.complete && (
        <>
          <button
            type="button"
            className="mg-menu-control"
            onClick={() => setOverlay("menu")}
          >
            {t("trainingLastOrders.menu")}
          </button>
          <button type="button" className="mg-reset" onClick={() => setOverlay("reset")}>
            {t("trainingLastOrders.reset")}
          </button>
        </>
      )}
      {tools}
    </>
  );
  return (
    <div
      className="mg-match"
      data-world={world}
      data-night={night}
      data-complete={game.complete}
    >
      {game.complete ? (
        <Results
          variant={variant}
          game={game}
          onCard={onCard}
          onRestart={() => onRestart(true)}
          onMenu={onMenu}
        />
      ) : (
        <div className="mg-play">
          {children(match)}
          <Scoreboard
            variant={variant}
            travelling={match.travelling}
            game={game}
            play={play}
            onCard={onCard}
            waiting={waiting}
            automatic={automatic}
            problem={problem}
            missing={missing}
          />
          {play ? (
            <Feedback game={game} play={play} speed={speed} />
          ) : problem || missing ? (
            <div role="status" className="mg-notice">
              <strong>
                {missing
                  ? t("trainingLastOrders.unread", { index: game.darts.length + 1 })
                  : t("scoring." + problem)}
              </strong>
              {problem === "stopped" && <p>{t("scoring.stoppedHelp")}</p>}
              {problem === "offline" && <p>{t("scoring.help")}</p>}
              {missing && <p>{t("trainingLastOrders.unreadHint")}</p>}
              {missing ? (
                <button type="button" onClick={() => setOverlay("fill")}>
                  {t("trainingLastOrders.missing")}
                </button>
              ) : (
                <button type="button" onClick={isTV ? () => setOverlay("board") : match.toggleManual}>
                  {t(isTV ? "trainingLastOrders.board" : "scoring.disconnect")}
                </button>
              )}
            </div>
          ) : waiting ? (
            <Handoff variant={variant} game={game} />
          ) : null}
        </div>
      )}
      <footer className="mg-controls" aria-label={t("trainingLastOrders.controls")}>
        <div className="mg-bar">
          <button
            type="button"
            className="mg-settings mg-icon"
            aria-label={t("trainingLastOrders.controls")}
            onClick={() => setOverlay("settings")}
          >
            <Settings2 aria-hidden />
          </button>
          <div className="mg-options">{controls}</div>
          {!game.complete && (
            <>
              <button
                type="button"
                className="mg-icon mg-card-link"
                aria-label={t("trainingMiniGolf.scorecard")}
                title={t("trainingMiniGolf.scorecard")}
                onClick={onCard}
              >
                <ListOrdered aria-hidden size={21} />
              </button>
              {!automatic && (
                <button type="button" disabled={!onStroke} onClick={() => onStroke?.(miss)}>
                  {t("trainingMiniGolf.miss")}
                </button>
              )}
              <button
                type="button"
                disabled={!canAdvance}
                onClick={() => setOverlay("early")}
              >
                {t("trainingLastOrders.nextPlayer")}
              </button>
            </>
          )}
          {!isTV && (<button
            type="button"
            className="mg-correct"
            disabled={!match.canCorrect}
            onClick={() => setOverlay("edit")}
          >
            {t("trainingLastOrders.correctDart")}
          </button>)}
        </div>
      </footer>
      {overlay === "card" && <Scorecard variant={variant} game={game} onClose={close} />}
      {overlay === "settings" && (
        <Panel
          title={t("trainingLastOrders.controls")}
          className="mg-settings-panel"
          onClose={close}
        >
          <div className="mg-options">{controls}</div>
        </Panel>
      )}
      {(overlay === "edit" || overlay === "fill") && (
        <Editor
          game={game}
          missing={overlay === "fill"}
          onClose={close}
          onEntry={(i, shot) => {
            if (overlay === "fill") match.fill(shot);
            else match.edit(i, shot);
            close();
          }}
          onUndo={() => {
            match.undo();
            close();
          }}
        />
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
                match.toggleManual();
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
            {t(overlay === "early" ? "trainingLastOrders.earlyHint" : variant + ".discard")}
          </p>
          <button
            type="button"
            className="pill"
            onClick={() => {
              if (overlay === "menu") onMenu();
              else if (overlay === "reset") onRestart(false);
              else {
                match.advance();
                close();
              }
            }}
          >
            {t(
              overlay === "menu"
                ? "trainingLastOrders.endGame"
                : overlay === "reset"
                  ? "trainingLastOrders.reset"
                  : "trainingLastOrders.nextPlayer",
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

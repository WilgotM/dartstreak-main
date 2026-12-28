import { useTVBack } from "../useTVBack";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useTranslation } from "react-i18next";
import { ListOrdered, LocateFixed, Map, RotateCcw, Settings2 } from "lucide-react";
import type { PartyPlayer } from "../usePartyPlayers";
import { frameOf, laneOf, playerOf, rackOf, visitOver } from "./game";
import { miss, powerAt, type Lane, type Shot } from "./lane";
import { Dial, Editor, Panel } from "./Panels";
import { Card, Feedback, Results, Scores } from "./Scores";
import { useCues, type Sound } from "./sound";
import useBowling from "./useBowling";
import type { Venue, View } from "./view";

interface Props {
  players: PartyPlayer[];
  lanes: Lane[];
  scene: RefObject<View | null>;
  venue: Venue;
  tools: ReactNode;
  sound: Sound;
  paused: boolean;
  onRestart: () => void;
  onMenu: () => void;
}
type Dialog = "card" | "reset" | "menu" | "settings" | "edit" | "fill" | "board" | null;

export default function Match({
  players,
  lanes,
  scene,
  venue,
  tools,
  sound,
  paused,
  onRestart,
  onMenu,
}: Props) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const showCard = () => setDialog("card");
  const [aim, setAim] = useState<Shot | null>(null);
  const [overhead, setOverhead] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const started = useRef(0);
  const match = useBowling(players, lanes, paused || !!dialog);
  const {
    game,
    play,
    guide,
    automatic,
    problem,
    missing,
    waiting,
    revealed,
    canEdit,
    canReplay,
  } = match;
  const shown = play && (!revealed || play.replay) ? play.start : game;
  const lane = laneOf(shown);
  const finished = game.complete && !play;
  const bot = playerOf(game).botLevelId;
  const active = !play && !visitOver(game) && !waiting && !problem && !missing;
  const preview = active && !bot;
  const shot = aim ?? guide;
  const mask = play
    ? revealed
      ? play.roll.after
      : play.roll.before
    : visitOver(game)
      ? (frameOf(game).at(-1)?.after ?? 0)
      : rackOf(frameOf(game));
  const camera = t(overhead ? "trainingMiniGolf3d.return" : "trainingMiniGolf3d.overview");
  useCues(sound, play, match.reduced, finished);
  useLayoutEffect(() => {
    if (play) started.current = performance.now();
    setAim(null);
    setOverhead(false);
  }, [play, game, guide, automatic]);
  useLayoutEffect(() => {
    scene.current = {
      mode: "play",
      venue,
      player: shown.current,
      mask,
      lane,
      frame: frame.current,
      play,
      started: started.current,
      revealed,
      overhead,
      aim: active ? shot : null,
    };
    return () => {
      scene.current = null;
    };
  });
  useEffect(() => {
    if (!preview || paused || dialog) return;
    const change = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "c") setOverhead((old) => !old);
      if (e.key === "Escape") setOverhead(false);
    };
    window.addEventListener("keydown", change);
    return () => window.removeEventListener("keydown", change);
  }, [preview, dialog, paused]);
  useTVBack(() => overhead ? setOverhead(false) : finished ? onMenu() : setDialog("menu"));
  const settings = (
    <>
      <div
        className="bowl-tools"
        onClick={() => {
          if (dialog === "settings") close();
        }}
      >
        {tools}
      </div>
      {match.configured && (
        <button
          type="button"
          className="bowl-connect"
          data-live={automatic && !problem}
          onClick={() => setDialog("board")}
        >
          {t("scoring.name")}
        </button>
      )}
      <button type="button" onClick={() => setDialog("menu")}>
        {t("trainingLastOrders.menu")}
      </button>
      <button type="button" onClick={() => setDialog("reset")}>
        {t("trainingLastOrders.reset")}
      </button>
    </>
  );

  return (
    <div className="bowl-match">
      {finished ? (
        <Results
          game={game}
          onRestart={onRestart}
          onMenu={onMenu}
          onCard={showCard}
          onReplay={canReplay ? match.replay : undefined}
          onEdit={!isTV && canEdit ? () => setDialog("edit") : undefined}
        />
      ) : (
        <>
          <div className="bowl-stage">
            <div className="mg3-frame" ref={frame} aria-hidden />
            <Scores game={shown} mask={mask} play={play} onCard={showCard} />
            <button
              type="button"
              className="mg3-camera mg-icon"
              aria-label={camera}
              aria-keyshortcuts="C"
              title={camera + " (C)"}
              disabled={!preview}
              aria-pressed={overhead}
              onClick={() => setOverhead(!overhead)}
            >
              {overhead ? <LocateFixed aria-hidden /> : <Map aria-hidden />}
            </button>
            {preview && (
              <div className="mg3-wheel" data-auto={automatic}>
                <div className="mg3-dial bowl-target">
                  <Dial
                    shot={shot}
                    onAim={setAim}
                    onRoll={match.manual ? match.roll : undefined}
                    focus
                  />
                  {aim && (
                    <i
                      aria-hidden
                      className="bowl-suggestion"
                      style={{ left: 50 + guide.x * 40 + "%", top: 50 + guide.y * 40 + "%" }}
                    />
                  )}
                </div>
                <span>
                  {automatic
                    ? t("trainingBowling.target", {
                        hit: guide.label,
                        power: Math.round(powerAt(guide.x, guide.y) * 100),
                      })
                    : t("trainingBowling.manual")}
                </span>
              </div>
            )}
            {play ? (
              <Feedback play={play} revealed={revealed} />
            ) : problem || missing ? (
              <div className="bowl-notice" role="status">
                <strong>
                  {missing
                    ? t("trainingLastOrders.unread", { index: frameOf(game).length + 1 })
                    : t("scoring." + problem)}
                </strong>
                {problem === "stopped" && <p>{t("scoring.stoppedHelp")}</p>}
                {problem === "offline" && <p>{t("scoring.help")}</p>}
                {missing && <p>{t("trainingLastOrders.unreadHint")}</p>}
                {isTV ? (
                <button type="button" className="pill" onClick={() => setDialog("board")}>
                  {t("trainingLastOrders.board")}
                </button>
              ) : (
                <button
                  type="button"
                  className="pill"
                  onClick={missing ? () => setDialog("fill") : match.toggleManual}
                >
                  {t(missing ? "trainingLastOrders.missing" : "scoring.disconnect")}
                </button>
              )}
              </div>
            ) : waiting || bot || match.canAdvance ? (
              <div role="status" className="bowl-feedback">
                <span>
                  {waiting
                    ? t("scoring.takeout")
                    : bot
                      ? t("trainingBowling.playerTurn", { name: playerOf(game).name })
                      : t("trainingLastOrders.nextPlayer")}
                </span>
              </div>
            ) : null}
          </div>
          <footer className="bowl-controls" aria-label={t("trainingLastOrders.controls")}>
            <button
              className="mg-icon bowl-settings"
              type="button"
              aria-label={t("trainingLastOrders.controls")}
              onClick={() => setDialog("settings")}
            >
              <Settings2 aria-hidden />
            </button>
            <div className="bowl-options">{settings}</div>
            <button
              className="mg-icon"
              type="button"
              aria-label={t("trainingBowling.scorecard")}
              title={t("trainingBowling.scorecard")}
              onClick={showCard}
            >
              <ListOrdered aria-hidden />
            </button>
            <button
              type="button"
              className="bowl-replay"
              disabled={!canReplay}
              onClick={match.replay}
              aria-label={t("trainingBowling.replay")}
              title={t("trainingBowling.replay")}
            >
              <RotateCcw aria-hidden size={18} />
              <span>{t("trainingBowling.replay")}</span>
            </button>
            {match.canAdvance ? (
              <button type="button" onClick={match.advance}>
                {t("trainingLastOrders.nextPlayer")}
              </button>
            ) : !isTV && (
              <button
                type="button"
                disabled={!preview || (!match.manual && !automatic)}
                onClick={() => match.roll(miss)}
              >
                {t("trainingMiniGolf.miss")}
              </button>
            )}
            {!isTV && (<button type="button" disabled={!canEdit} onClick={() => setDialog("edit")}>
              {t("trainingLastOrders.correctDart")}
            </button>)}
          </footer>
        </>
      )}
      {dialog === "card" && <Card game={shown} onClose={close} />}
      {dialog === "settings" && (
        <Panel
          className="bowl-settings-panel"
          title={t("trainingLastOrders.controls")}
          onClose={close}
        >
          {settings}
        </Panel>
      )}
      {dialog === "board" && isTV && <BoardControls onClose={close} />}
      {dialog === "board" && !isTV && (
        <Panel title={t("trainingLastOrders.board")} onClose={close}>
          <p>{t("trainingLastOrders.boardHelp")}</p>
          <button
            className="pill"
            type="button"
            onClick={() => {
              match.toggleManual();
              close();
            }}
          >
            {t(automatic ? "scoring.manualGame" : "trainingLastOrders.backToBoard")}
          </button>
        </Panel>
      )}
      {(dialog === "fill" || dialog === "edit") && (
        <Editor
          game={game}
          missing={dialog === "fill"}
          onClose={close}
          onEntry={(i, s) => {
            if (dialog === "fill") match.fill(s);
            else match.edit(i, s);
            close();
          }}
          onUndo={() => {
            match.undo();
            close();
          }}
        />
      )}
      {(dialog === "menu" || dialog === "reset") && (
        <Panel
          title={t(
            dialog === "menu"
              ? "trainingLastOrders.confirmMenu"
              : "trainingLastOrders.confirmReset",
          )}
          onClose={close}
        >
          <p>{t("trainingBowling.discard")}</p>
          <button
            className="pill"
            type="button"
            onClick={dialog === "menu" ? onMenu : onRestart}
          >
            {t(dialog === "menu" ? "trainingLastOrders.endGame" : "trainingLastOrders.reset")}
          </button>
          <button className="ghost-pill" type="button" onClick={close}>
            {t("common.cancel")}
          </button>
        </Panel>
      )}
    </div>
  );
}

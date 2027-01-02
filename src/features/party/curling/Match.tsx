import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Crosshair, Scan } from "lucide-react";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import { MatchMenu, MatchTools } from "../MatchMenu";
import { useTVBack } from "../useTVBack";
import { miss, shotAt, type Shot } from "../dartPosition";
import { current, liveScores, playerOf, standings, type Game } from "./game";
import { distance, rings } from "./physics";
import { timing, type Play } from "./session";
import type { Sound } from "./sound";
import type { View } from "./view";
import { Panel, Results, Scorecard, StoneIcon } from "./Panels";
import Target from "./Target";
import useCurling from "./useCurling";

interface Props {
  initial: Game;
  scene: RefObject<View | null>;
  sound: Sound;
  paused: boolean;
  onHelp: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
  onRestart: () => void;
  onMenu: () => void;
}
type Dialog = "scores" | "board" | "reset" | "leave" | null;
const bull = shotAt(0, 0);

const Scoreboard = memo(function Scoreboard({ game, open }: { game: Game; open: () => void }) {
  const { t } = useTranslation();
  const turn = current(game);
  const rows = standings(game).sort((a, b) => a.index - b.index);
  return (
    <button type="button" className="curl-board" onClick={open} aria-label={t("trainingCurling.scores")}
      data-many={rows.length > 4}>
      <span className="curl-head">
        <span>{t("trainingCurling.end", { index: game.end + 1, total: game.length })}</span>
        <span>{t("trainingCurling.setup." + game.mode)}</span>
      </span>
      <span className="curl-rows">
        {rows.map(({ player, total, index, live }) => (
          <span key={player.id} className="curl-row" data-current={index === turn}>
            <StoneIcon colour={player.color} />
            <span>{player.name}</span>
            <small>{live > 0 ? "+" + live : ""}</small>
            <strong>{total}</strong>
          </span>
        ))}
      </span>
    </button>
  );
});

function Feedback({ play, revealed }: { play: Play; revealed: boolean }) {
  const { t } = useTranslation();
  const { flight, shot, before, after } = play;
  const s = flight.delivered;
  if (!revealed) {
    if (play.replay) return t("trainingCurling.replaying");
    return shot.estimated ? t("trainingCurling.estimate", { hit: shot.label }) : shot.label;
  }
  const gain = liveScores(after)[current(after)] - liveScores(before)[current(before)];
  const key = !flight.duration ? "miss" : !s ? "out" : distance(s) <= rings[0] ? "button"
    : flight.hits.some((h) => h.out) ? "takeout"
    : flight.hits.some((h) => !h.out) ? "bump"
    : distance(s) > rings[3] && gain === 0 ? "outside" : "in";
  return t("trainingCurling." + key) + (gain ? "  " + (gain > 0 ? "+" : "") + gain : "");
}

export default function Match({ initial, scene, sound, paused, onHelp, fullscreen, onFullscreen, onRestart, onMenu }: Props) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [aim, setAim] = useState<Shot | null>(null);
  const [overhead, setOverhead] = useState(false);
  const time = useRef(0);
  const match = useCurling(initial, paused || !!dialog || menuOpen);
  const { game, play, revealed, automatic, problem, canAim, manual, reduced, waiting, skip } = match;
  const shown = play ? revealed ? play.after : play.before : game;
  const turn = playerOf(shown);
  const finished = !play && game.complete;
  const replaying = !!play?.replay;
  const close = () => setDialog(null);
  const card = useCallback(() => setDialog("scores"), []);
  const camera = t(overhead ? "trainingCurling.return" : "trainingCurling.overview");

  useLayoutEffect(() => {
    if (play) time.current = performance.now() + timing(play, reduced).windup;
  }, [play, reduced]);
  useLayoutEffect(() => {
    setAim(null);
    setOverhead(false);
  }, [play, game, automatic]);
  useLayoutEffect(() => {
    scene.current = {
      mode: "play", stones: shown.stones, player: current(shown),
      aim: canAim || match.bot || match.missing ? aim ?? bull : null,
      overhead: overhead || (reduced && !!play) || (!play && game.count === 3),
      flight: play?.flight ?? null, started: time.current,
      speed: play ? timing(play, reduced).speed : 1, revealed, finished,
    };
  }, [scene, shown, canAim, match.bot, match.missing, aim, overhead, game.count, play, reduced, revealed, finished]);
  useEffect(() => {
    if (!play || !sound.enabled) return;
    sound.audio.delivery(play, reduced);
    return () => sound.audio.stop();
  }, [play, reduced, sound.enabled, sound.audio]);
  useTVBack(finished ? onMenu : overhead ? () => setOverhead(false) : replaying ? skip : null);
  useEffect(() => {
    if (isTV || paused || dialog || menuOpen) return;
    function change(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (canAim && e.key.toLowerCase() === "c") setOverhead((old) => !old);
      if (e.key === "Escape") {
        if (overhead) setOverhead(false);
        else if (replaying) skip();
        else if (finished) onMenu();
      }
    }
    window.addEventListener("keydown", change);
    return () => window.removeEventListener("keydown", change);
  }, [canAim, dialog, menuOpen, paused, finished, onMenu, overhead, replaying, skip]);

  return (
    <div className="curl-match" data-tv-playing={!game.complete && !problem} data-moving={!!play}>
      {finished && (
        <Results game={game} onRestart={onRestart} onMenu={onMenu}
          onReplay={match.canReplay ? match.replay : undefined} />
      )}
      {game.complete && replaying && (
        <button type="button" className="curl-turn curl-replay" data-tv-autofocus onClick={skip}>
          <StoneIcon colour={turn.color} />
          <div>
            <strong>{turn.name}</strong>
            <span>{t("trainingCurling.replaying")}</span>
          </div>
          <span>{t("common.close")}</span>
        </button>
      )}
      <div className="curl-hud" hidden={game.complete}>
        <Scoreboard game={shown} open={card} />
        <div className="curl-turn" role="status">
          <StoneIcon colour={turn.color} />
          <div>
            <strong>{turn.name}</strong>
            <span>{t("trainingCurling.stone", { index: Math.min(3, (play?.before ?? game).count + 1) })}</span>
          </div>
          <div className="curl-pips" aria-hidden>
            {[0, 1, 2].map((i) => <i key={i} data-spent={i < shown.count} />)}
          </div>
        </div>
        <button type="button" className="curl-icon curl-camera" title={camera} aria-label={camera}
          aria-pressed={overhead} onClick={() => setOverhead(!overhead)}>
          {overhead ? <Crosshair aria-hidden /> : <Scan aria-hidden />}
        </button>
        <div className="curl-dial" data-visible={isTV ? !problem || !!play : canAim || match.missing}>
          <Target stones={shown.stones} aim={play?.shot ?? aim ?? bull} onAim={setAim}
            onThrow={manual ? match.deliver : undefined} />
          <span role="status">{isTV && play ? <Feedback play={play} revealed={revealed} />
            : match.missing ? t("trainingCurling.missing")
            : automatic ? t("trainingCurling.guide") : aim?.label ?? t("trainingCurling.tap")}</span>
        </div>
        {play ? !isTV && (
          <div className="curl-feedback" role="status" data-reveal={revealed}>
            <strong><Feedback play={play} revealed={revealed} /></strong>
          </div>
        ) : problem ? (
          <section className="curl-notice" role="status">
            <h2>{t("scoring." + problem)}</h2>
            {problem === "stopped" && <p>{t("scoring.stoppedHelp")}</p>}
            {problem === "offline" && <p>{t("scoring.help")}</p>}
            <button type="button" className="pill" data-tv-autofocus autoFocus={isTV && !dialog && !menuOpen && !paused} onClick={() => setDialog("board")}>
              {t("trainingLastOrders.board")}
            </button>
            {!isTV && <button type="button" className="ghost-pill" onClick={match.toggleManual}>
              {t("scoring.manualGame")}
            </button>}
          </section>
        ) : waiting || match.bot || match.canAdvance ? (
          <div role="status" className="curl-feedback">
            {match.canAdvance ? (
              <button type="button" className="pill" onClick={match.advance}>
                {t("trainingLastOrders.nextPlayer")}
              </button>
            ) : (
              <strong>{waiting ? t("scoring.takeout") : t("trainingCurling.bot")}</strong>
            )}
          </div>
        ) : null}
        <MatchMenu disabled={finished || paused || !!dialog || overhead || replaying} onOpenChange={setMenuOpen}
          onExit={() => setDialog("leave")}>
          <button type="button" onClick={card}>{t("trainingCurling.scores")}</button>
          <button type="button" disabled={!match.canReplay} onClick={match.replay}>
            {t("trainingCurling.replay")}
          </button>
          {!isTV && (!automatic || match.missing) && (
            <button type="button" disabled={!canAim && !match.missing} onClick={() => match.deliver(miss)}>
              {t("trainingCurling.miss")}
            </button>
          )}
          <button type="button" disabled={!match.canUndo} onClick={match.undo}>{t("trainingCurling.undo")}</button>
          {match.configured && (
            <button type="button" onClick={() => setDialog("board")}>{t("scoring.name")}</button>
          )}
          {!isTV && match.configured && (
            <button type="button" onClick={match.toggleManual}>
              {t(automatic ? "scoring.manualGame" : "trainingLastOrders.backToBoard")}
            </button>
          )}
          <MatchTools help={t("trainingCurling.rules.title")} onHelp={onHelp}
            fullscreen={fullscreen} onFullscreen={onFullscreen} />
          <button type="button" onClick={sound.toggle}>
            {t("trainingLastOrders.effects")} · {t(sound.enabled ? "trainingLastOrders.on" : "trainingLastOrders.off")}
          </button>
          <button type="button" onClick={() => setDialog("reset")}>{t("trainingLastOrders.reset")}</button>
        </MatchMenu>
      </div>
      {dialog === "board" && <BoardControls onClose={close} />}
      {dialog === "scores" && (
        <Panel title={t("trainingCurling.scores")} onClose={close} className="curl-scores">
          <Scorecard game={shown} />
          <p>{t("trainingCurling.live")}</p>
          <button type="button" className="pill" data-tv-autofocus onClick={close}>{t("common.close")}</button>
        </Panel>
      )}
      {(dialog === "leave" || dialog === "reset") && (
        <Panel title={t(dialog === "leave" ? "trainingLastOrders.confirmMenu" : "trainingLastOrders.confirmReset")}
          onClose={close}>
          <p>{t("trainingCurling.discard")}</p>
          <button type="button" className="pill" onClick={dialog === "leave" ? onMenu : onRestart}>
            {t(dialog === "leave" ? "trainingLastOrders.endGame" : "trainingLastOrders.reset")}
          </button>
          <button type="button" className="ghost-pill" onClick={close}>{t("common.cancel")}</button>
        </Panel>
      )}
    </div>
  );
}

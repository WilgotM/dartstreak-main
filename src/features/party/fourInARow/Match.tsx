import { useTVBack } from "../useTVBack";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import { useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, PencilLine, RefreshCw, Settings2, Undo2 } from "lucide-react";
import type { PartyPlayer } from "../usePartyPlayers";
import { Title } from "./Artwork";
import Board from "./Board";
import { Entry, Panel, Slots } from "./Panels";
import { targets, type Side } from "./game";
import useGame from "./useGame";
import useGameAudio from "./useGameAudio";

interface MatchProps {
  players: PartyPlayer[];
  starter: Side;
  paused: boolean;
  demo: boolean;
  tools: ReactNode;
  onRestart: (alternate: boolean) => void;
  onMenu: () => void;
}

type Overlay = "board" | "options" | "reset" | "menu" | { index: number; previous: boolean } | null;

export default function Match({
  players,
  starter,
  paused,
  demo,
  tools,
  onRestart,
  onMenu,
}: MatchProps) {
  const { t } = useTranslation();
  const [overlay, setOverlay] = useState<Overlay>(null);
  const close = () => setOverlay(null);
  const locked = paused || overlay !== null;
  const match = useGame(players, starter, demo, locked);
  const { game, bot, done, automatic, waiting, missing, problem, manual, prior } = match;
  const { effects, setEffects, music, setMusic } = useGameAudio(game);
  const { current, result, darts } = game;
  const names = players.map((player) => player.name.trim());
  const winner = result?.length ? names[current] : null;
  const active = !result || !!winner;
  const showSlots =
    !result && (!!darts.length || (automatic && !waiting && !problem && !missing) || bot);
  const notice = !result && (problem || missing);
  const edit = (index: number, previous = false) => setOverlay({ index, previous });
  const entry = typeof overlay === "object" ? overlay : null;
  const visit = entry?.previous ? prior : game;
  const canEdit = !isTV && !missing && ((!bot && !!darts.length) || !!prior?.darts.length);
  const showBoard = match.configured && !demo;
  const exit = () => (result ? onMenu() : setOverlay("menu"));
  useTVBack(() => exit());
  const demoReady = !bot && !done && !result;
  const mark = manual ? match.mark : demo && demoReady ? match.tryDart : undefined;
  const stateLabel = winner
    ? t("trainingFourInARow.winner")
    : waiting
      ? t("trainingFourInARow.takeout")
      : notice
        ? t("trainingFourInARow.paused")
        : done
          ? t(game.drop === null ? "trainingFourInARow.noHit" : "trainingFourInARow.hit")
          : t("trainingFourInARow.toThrow");

  return (
    <div
      className="four-match"
      style={{ "--player": current === 0 ? "var(--red)" : "var(--yellow)" } as CSSProperties}
      onClick={(event) => {
        // Pointer actions shouldn't leave Space bound to a menu or fullscreen.
        if (demo && event.detail && event.currentTarget.contains(event.target as Node))
          event.currentTarget
            .querySelector<HTMLButtonElement>(".four-demo")
            ?.focus({ preventScroll: true });
      }}
    >
      <div className="four-stage">
        <header className="four-hud">
          {names.map((name, side) => (
            <div
              key={side}
              className="four-seat"
              data-side={side}
              aria-current={side === current && active}
              data-long={name.length > 10}
              title={name}
            >
              <div className="four-token" aria-hidden="true" />
              <bdi>{name}</bdi>
              {side === current && active && <span className="four-badge">{stateLabel}</span>}
            </div>
          ))}
          <div className="four-center">
            <Title />
            {showSlots && (
              <Slots
                game={game}
                add={!isTV && (manual || (!!problem && !waiting && !done))}
                onSelect={isTV || bot || missing ? undefined : (index) => edit(index)}
              />
            )}
          </div>
        </header>
        <Board game={game} names={names} demo={demo} onMark={mark} />
      </div>

      <footer className="four-controls" aria-label={t("trainingLastOrders.controls")}>
        <div className="four-left">
          <button
            type="button"
            className="four-icon"
            aria-label={t("trainingLastOrders.menu")}
            title={t("trainingLastOrders.menu")}
            onClick={exit}
          >
            <ChevronLeft aria-hidden />
          </button>
          <button
            type="button"
            className="four-icon four-settings"
            aria-label={t("trainingLastOrders.controls")}
            title={t("trainingLastOrders.controls")}
            onClick={() => setOverlay("options")}
          >
            <Settings2 aria-hidden />
          </button>
        </div>
        <div className="four-action">
          {result ? (
            <>
              <strong role="status" className="four-result" title={winner}>
                {winner
                  ? t("trainingLastOrders.winner", { player: winner })
                  : t("trainingFourInARow.draw")}
              </strong>
              <button
                type="button"
                key="rematch"
                className="pill four-rematch"
                autoFocus
                onClick={() => onRestart(true)}
              >
                <RefreshCw aria-hidden size={18} />
                {t("trainingLastOrders.playAgain")}
              </button>
            </>
          ) : notice ? (
            <>
              <strong role="status">
                {missing
                  ? t("trainingLastOrders.unread", { index: darts.length + 1 })
                  : t("scoring." + problem)}
              </strong>
              {isTV ? (
                <button type="button" className="pill" onClick={() => setOverlay("board")}>
                  {t("trainingLastOrders.board")}
                </button>
              ) : (
                <button
                type="button"
                className="pill"
                onClick={() => (missing ? edit(darts.length) : match.toggleManual())}
              >
                {t(missing ? "trainingLastOrders.missing" : "scoring.disconnect")}
              </button>
              )}
            </>
          ) : demo ? (
            <button
              type="button"
              className="pill four-demo"
              autoFocus
              aria-disabled={!demoReady}
              onClick={() => match.tryDart()}
            >
              {bot ? (
                t("trainingDartbot.throwing")
              ) : done ? (
                t("trainingLastOrders.demoClear")
              ) : (
                <>
                  {t("trainingLastOrders.demoThrow")}
                  <kbd>{t("trainingLastOrders.space")}</kbd>
                </>
              )}
            </button>
          ) : bot ? (
            <strong role="status">{t("trainingDartbot.throwing")}</strong>
          ) : automatic ? (
            <>
              <button
                type="button"
                className="four-live"
                data-live={!waiting}
                onClick={() => setOverlay("board")}
                aria-label={t("scoring.name") + " · " + t("trainingLastOrders.board")}
              >
                {t("scoring.name")}
              </button>
              <strong role="status">
                {waiting
                  ? t("scoring.takeout")
                  : done
                    ? t("trainingFourInARow.turnOver")
                    : t("trainingLastOrders.active", {
                        player: names[current],
                        index: darts.length + 1,
                      })}
              </strong>
              {match.canPass && (
                <button type="button" className="pill" onClick={match.pass}>
                  {t("trainingLastOrders.nextPlayer")}
                </button>
              )}
            </>
          ) : (
            <>
              <span className="four-instruction">{t("trainingFourInARow.tap")}</span>
              <button
                type="button"
                className="pill four-enter"
                disabled={!manual}
                onClick={() => edit(darts.length)}
              >
                {t("trainingLastOrders.manual")}
              </button>
              <button
                type="button"
                className="ghost-pill"
                disabled={!match.canPass}
                onClick={match.pass}
              >
                {t("trainingFourInARow.noHit")}
              </button>
            </>
          )}
        </div>
        <div className="four-right">
          {canEdit && (
            <button
              type="button"
              className="four-icon four-edit"
              aria-label={t("trainingLastOrders.correctDart")}
              title={t("trainingLastOrders.correctDart")}
              onClick={() => edit((prior ?? game).darts.length - 1, !!prior)}
            >
              <PencilLine aria-hidden />
            </button>
          )}
          <button
            type="button"
            className="four-icon four-backstep"
            disabled={!match.canUndo}
            aria-label={t("dartControls.undo")}
            title={t("dartControls.undo")}
            onClick={match.undo}
          >
            <Undo2 aria-hidden />
          </button>
          {tools}
        </div>
      </footer>
      <div role="status" className="sr-only">
        {game.drop !== null &&
          t("trainingFourInARow.placed", {
            player: names[current],
            target: targets[game.drop % targets.length],
          })}
        {!result &&
          !notice &&
          !waiting &&
          t("trainingLastOrders.ready", { player: names[current] })}
      </div>

      {overlay === "options" && (
        <Panel title={t("trainingLastOrders.controls")} onClose={close} className="four-options">
          <button type="button" aria-pressed={effects} onClick={() => setEffects(!effects)}>
            {t("trainingLastOrders.effects")}
            <span>{t(effects ? "trainingLastOrders.on" : "trainingLastOrders.off")}</span>
          </button>
          <button type="button" aria-pressed={music} onClick={() => setMusic(!music)}>
            {t("trainingLastOrders.music")}
            <span>{t(music ? "trainingLastOrders.on" : "trainingLastOrders.off")}</span>
          </button>
          {showBoard && (
            <button type="button" onClick={() => setOverlay("board")}>
              {t("trainingLastOrders.board")}
              <span>{automatic ? t("scoring.name") : t("scoring.manual")}</span>
            </button>
          )}
          {canEdit && (
            <button type="button" onClick={() => edit((prior ?? game).darts.length - 1, !!prior)}>
              {t("trainingLastOrders.correctDart")}
            </button>
          )}
          <button type="button" onClick={() => setOverlay("reset")}>
            {t("trainingLastOrders.reset")}
          </button>
          <button type="button" onClick={exit}>
            {t("trainingLastOrders.menu")}
          </button>
        </Panel>
      )}
      {overlay === "board" && isTV && <BoardControls onClose={close} />}
      {overlay === "board" && !isTV && (
        <Panel title={t("trainingLastOrders.board")} onClose={close}>
          <p>
            {t(
              problem === "stopped"
                ? "scoring.stoppedHelp"
                : problem === "offline"
                  ? "scoring.help"
                  : "trainingLastOrders.boardHelp",
            )}
          </p>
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
      {(overlay === "reset" || overlay === "menu") && (
        <Panel
          title={t(
            overlay === "reset"
              ? "trainingLastOrders.confirmReset"
              : "trainingLastOrders.confirmMenu",
          )}
          onClose={close}
        >
          <p>{t("trainingFourInARow.discard")}</p>
          <button
            type="button"
            className="pill"
            onClick={overlay === "reset" ? () => onRestart(false) : onMenu}
          >
            {t(overlay === "reset" ? "trainingLastOrders.reset" : "trainingLastOrders.endGame")}
          </button>
          <button type="button" className="ghost-pill" onClick={close}>
            {t("common.cancel")}
          </button>
        </Panel>
      )}
      {entry && (
        <Entry
          game={visit}
          index={entry.index}
          name={names[visit.current]}
          previous={entry.previous}
          missing={missing}
          onClose={close}
          onSelect={(index) => edit(index, entry.previous)}
          onUndo={
            match.canUndo
              ? () => {
                  match.undo();
                  close();
                }
              : undefined
          }
          onRecord={(dart) => {
            const keepOpen = match.record(entry.index, dart, entry.previous);
            if (keepOpen) edit(entry.index + 1);
            else close();
          }}
        />
      )}
    </div>
  );
}

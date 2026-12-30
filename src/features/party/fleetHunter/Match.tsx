import { MatchMenu } from "../MatchMenu";
import { useTVBack } from "../useTVBack";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Music2, Volume2, VolumeX } from "lucide-react";
import type { PartyPlayer } from "../usePartyPlayers";
import { miss, type Options } from "./fleet";
import { Banner, FleetList, Instruments, Results } from "./Instruments";
import { Editor, Panel } from "./Panels";
import { Radar } from "./Radar";
import useBattle from "./useBattle";
import useFleetAudio from "./useFleetAudio";

interface MatchProps {
  players: PartyPlayer[];
  options: Options;
  seed: number;
  tools: ReactNode;
  paused: boolean;
  onRestart: () => void;
  onMenu: () => void;
}
type Dialog = "menu" | "reset" | "board" | "early" | "edit" | "fill" | null;

export default function Match({
  players,
  options,
  seed,
  tools,
  paused,
  onRestart,
  onMenu,
}: MatchProps) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const blocked = paused || dialog !== null;
  const [selected, setSelected] = useState<number>();
  const close = () => setDialog(null);
  const edit = (index?: number) => {
    setSelected(index);
    setDialog("edit");
  };
  const session = useBattle(players, options, seed, blocked || menuOpen);
  const { game, won, effect, problem, missing, automatic, bot } = session;
  const finished = !!won && !effect;
  const { music, setMusic, effects, setEffects } = useFleetAudio(
    effect,
    game.visit,
    finished,
    session.waiting,
  );
  useTVBack(finished ? onMenu : null);
  const correction = (
    <button type="button" disabled={!session.canCorrect} onClick={() => edit()}>
      {t("trainingLastOrders.correctDart")}
    </button>
  );
  const settings = (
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
      {session.configured && (
        <button
          type="button"
          className="fh-board"
          data-connected={automatic && !problem}
          onClick={() => setDialog("board")}
        >
          {t("trainingLastOrders.board")}
        </button>
      )}
      <button type="button" onClick={() => setDialog("reset")}>
        {t("trainingLastOrders.reset")}
      </button>
    </>
  );
  return (
    <div className="fh-match" data-tv-playing={!finished} data-won={finished}>
      <div className="fh-play" inert={finished}>
        <FleetList game={game} />
        <div className="fh-centre">
          <Banner session={session} />
          <div className="fh-scope">
            <Radar
              game={game}
              effect={effect}
              onFire={automatic || bot || finished ? undefined : session.throwDart}
              locked={!session.manual}
            />
            {!effect && (problem || missing) && (
              <div className="fh-notice fh-box">
                <strong>
                  {missing
                    ? t("trainingLastOrders.unread", { index: game.darts.length + 1 })
                    : t("scoring." + problem)}
                </strong>
                {missing ? (
                  <>
                    <p>{t("trainingLastOrders.unreadHint")}</p>
                    <button type="button" className="pill" onClick={() => setDialog("fill")}>
                      {t("trainingLastOrders.missing")}
                    </button>
                  </>
                ) : (
                  <>
                    {problem === "stopped" && <p>{t("scoring.stoppedHelp")}</p>}
                    {problem === "offline" && <p>{t("scoring.help")}</p>}
                    <button type="button" onClick={isTV ? () => setDialog("board") : session.toggleManual}>
                  {t(isTV ? "trainingLastOrders.board" : "scoring.disconnect")}
                </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        <Instruments session={session} onEdit={edit} />
      </div>
      {finished && <Results game={game} won={won} onRestart={onRestart} onMenu={onMenu} />}
      <div className="fh-dock">
        {finished ? null : (
          <MatchMenu
            onExit={() => setDialog("menu")}
            disabled={blocked}
            onOpenChange={setMenuOpen}
          >
            <button type="button" disabled={!session.canPass} onClick={() => setDialog("early")}>
              {t("trainingLastOrders.nextPlayer")}
            </button>
            {correction}
            {tools}
            {settings}
          </MatchMenu>
        )}
        <div className="fh-controls" role="group" aria-label={t("trainingLastOrders.controls")}>
          {finished ? correction : !automatic && (
            <button type="button" disabled={!session.manual} onClick={() => session.throwDart(miss)}>
              {t("trainingMiniGolf.miss")}
            </button>
          )}
        </div>
      </div>
      {dialog === "board" && isTV && <BoardControls onClose={close} />}
      {dialog === "board" && !isTV && (
        <Panel title={t("trainingLastOrders.board")} onClose={close}>
          <p>{t("trainingLastOrders.boardHelp")}</p>
          {session.configured && (
            <button
              type="button"
              className="pill"
              onClick={() => {
                session.toggleManual();
                close();
              }}
            >
              {t(automatic ? "scoring.manualGame" : "trainingLastOrders.backToBoard")}
            </button>
          )}
        </Panel>
      )}
      {(dialog === "fill" || dialog === "edit") && (
        <Editor
          game={game}
          selected={selected}
          missing={dialog === "fill"}
          onClose={close}
          onEntry={(i, dart) => {
            if (dialog === "fill") session.fill(dart);
            else session.edit(i, dart);
            close();
          }}
          onUndo={
            session.canCorrect
              ? () => {
                  session.undo();
                  close();
                }
              : undefined
          }
        />
      )}
      {(dialog === "menu" || dialog === "reset" || dialog === "early") && (
        <Panel
          onClose={close}
          title={t(
            dialog === "menu"
              ? "trainingLastOrders.confirmMenu"
              : dialog === "reset"
                ? "trainingLastOrders.confirmReset"
                : "trainingLastOrders.early",
          )}
        >
          <p>
            {t(
              dialog === "early"
                ? "trainingLastOrders.earlyHint"
                : "trainingFleetHunter.discard",
            )}
          </p>
          <button
            className="pill"
            type="button"
            onClick={() => {
              if (dialog === "menu") onMenu();
              else if (dialog === "reset") onRestart();
              else {
                session.pass();
                close();
              }
            }}
          >
            {t(
              dialog === "menu"
                ? "trainingLastOrders.endGame"
                : dialog === "reset"
                  ? "trainingLastOrders.reset"
                  : "trainingLastOrders.nextPlayer",
            )}
          </button>
          <button className="ghost-pill" type="button" onClick={close}>
            {t("common.cancel")}
          </button>
        </Panel>
      )}
    </div>
  );
}

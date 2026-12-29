import { MatchTools } from "@/features/party/MatchMenu";
import { isTV } from "@/tv";
import PracticeButton from "@/features/party/PracticeButton";
import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { Link } from "react-router-dom";
import { ChevronLeft, CircleHelp, Maximize, Minimize, Minus, Plus, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppLayout } from "@/components/AppLayout";
import { Logo } from "@/components/Logo";
import DartbotSetup from "@/components/training/DartbotSetup";
import PlayerNameField from "@/features/party/PlayerNameField";
import usePartyPlayers, { type PartyPlayers } from "@/features/party/usePartyPlayers";
import { Lettering, Sign } from "@/features/party/lastOrders/Artwork";
import Match from "@/features/party/lastOrders/Match";
import { Panel, Rules } from "@/features/party/lastOrders/Panel";
import { modes, type BarMode } from "@/features/party/lastOrders/game";
import { setManualOverride, useBoardState } from "@/features/scoring/useBoard";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import "@/features/party/lastOrders/scene.css";
import "@/features/party/lastOrders/match.css";
import "@/features/party/lastOrders/table.css";
import "@/features/party/lastOrders/controls.css";
import "@/features/party/lastOrders/responsive.css";

const seatColors = [
  "#fc514b",
  "#5497ff",
  "#4fc258",
  "#bf60f7",
  "#fb8d28",
  "#3ed3d3",
  "#f5cf41",
  "#f75ba2",
];

interface LobbyProps {
  setup: PartyPlayers;
  onClose: () => void;
  onStart: (demo?: boolean) => void;
  onFullscreen?: () => void;
}

function Lobby({ setup, onClose, onStart, onFullscreen }: LobbyProps) {
  const { t } = useTranslation();
  const board = useBoardState();
  for (const image of ["glass", "lager", "foam", "keg", "spill"]) {
    preload(`/last-orders/${image}.webp`, { as: "image" });
  }
  return (
    <Panel title={t("trainingLastOrders.roster")} onClose={onClose} className="lo-lobby">
      <DartbotSetup {...setup.dartbot} />
      <div className="lo-roster-heading">
        <span>{t("trainingLastOrders.setup.count")}</span>
        {setup.canAdd && (
          <button type="button" onClick={setup.addPlayer}>
            <Plus aria-hidden size={17} /> {t("trainingRedZone.setup.addPlayer")}
          </button>
        )}
      </div>
      <form
        id="lo-roster"
        onSubmit={(event) => {
          event.preventDefault();
          if (!setup.error) onStart();
        }}
      >
        {setup.players.map((player, index) => {
          const label = t("trainingRedZone.setup.playerDefault", { index: index + 1 });
          return (
            <div className="lo-player-field" key={player.id}>
              <span style={{ backgroundColor: seatColors[index] }}>{index + 1}</span>
              <PlayerNameField setup={setup} player={player} label={label} />
              {setup.canRemove && (
                <button
                  type="button"
                  className="lo-icon"
                  onClick={() => setup.removePlayer(player.id)}
                  aria-label={
                    t("trainingRedZone.setup.removePlayer") + " " + (player.name || label)
                  }
                >
                  <Minus aria-hidden size={19} />
                </button>
              )}
            </div>
          );
        })}
        {setup.error && <p role="alert">{setup.error}</p>}
      </form>
      {board.mode === "board" && board.status === "stopped" && (
        <p role="status">{t("scoring.stopped")}</p>
      )}
      <div className="lo-start">
        <button type="submit" className="lo-primary" form="lo-roster" disabled={!!setup.error}>
          {t("trainingRedZone.setup.start")}
        </button>
        {onFullscreen && (
          <button
            type="button"
            className="lo-fullscreen-start"
            disabled={!!setup.error}
            aria-label={t("trainingLastOrders.setup.fullscreen")}
            title={t("trainingLastOrders.setup.fullscreen")}
            onClick={() => {
              onFullscreen();
              onStart();
            }}
          >
            <Maximize aria-hidden />
          </button>
        )}
      </div>
      {!isTV && (<button
        type="button"
        className="lo-try"
        disabled={!!setup.error}
        onClick={() => onStart(true)}
      >
        <Play aria-hidden size={16} fill="currentColor" />
        {t("trainingLastOrders.setup.demo")}
      </button>)}
    </Panel>
  );
}

function Menu({
  mode,
  onSelect,
  onOpen,
}: {
  mode: BarMode;
  onSelect: (mode: BarMode) => void;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  return (
    <section className="lo-menu">
      <h1>
        <Sign />
      </h1>
      <h2>
        <Lettering text={t("trainingLastOrders.rowdy")} />
      </h2>
      <div className="lo-choices" role="group" aria-label={t("trainingLastOrders.setup.mode")}>
        {modes.map((option, i) => (
          <button
            type="button"
            key={option}
            aria-pressed={option === mode}
            onClick={() => onSelect(option)}
          >
            <img src={`/last-orders/mode-${option}.webp`} alt="" draggable={false} />
            <strong>{t(`trainingLastOrders.modes.${option}.name`)}</strong>
            <span>
              {t(`trainingLastOrders.modes.${option}.intro`)}
              <br />
              {t(`trainingLastOrders.modes.${option}.hint`)}
            </span>
            <span className="lo-heat" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((dot) => (
                <i key={dot} data-lit={dot <= 2 * i} />
              ))}
            </span>
          </button>
        ))}
      </div>
      <p>{t("trainingLastOrders.basics")}</p>
      <button type="button" className="lo-primary" onClick={onOpen}>
        {t("trainingLastOrders.setup.start")}
      </button>
    </section>
  );
}

export default function TrainingLastOrders() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingLastOrders");
  const [mode, setMode] = useState<BarMode>("party");
  const [lobby, setLobby] = useState(false);
  const [match, setMatch] = useState(0);
  const [demo, setDemo] = useState(false);
  const [rules, setRules] = useState(false);
  const host = useRef(document.documentElement);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(host);
  const ownFullscreen = useRef(false);
  useEffect(
    () => () => {
      if (ownFullscreen.current && document.fullscreenElement)
        void document.exitFullscreen().catch(() => {});
    },
    [],
  );

  const toggleScreen = () => {
    ownFullscreen.current = !fullscreen;
    void toggleFullscreen();
  };

  const start = (trial = false) => {
    setup.remember();
    setLobby(false);
    setDemo(trial);
    setMatch((id) => id + 1);
  };

  return (
    <AppLayout hideNav>
      <div
        className="lo-scene"
        data-stage={match ? "match" : "menu"}
        onClick={(event) => {
          // Return Space to the throw button after pointer actions like
          // switching fullscreen. Leave keyboard navigation and dialogs alone.
          if (
            !match ||
            !demo ||
            !event.detail ||
            !event.currentTarget.contains(event.target as Node)
          )
            return;
          event.currentTarget
            .querySelector<HTMLButtonElement>(".lo-demo")
            ?.focus({ preventScroll: true });
        }}
      >
        <div className="lo-pub" aria-hidden="true" />
        <div className="lo-counter" aria-hidden="true" />
        {!match && (
          <Link
            className="lo-back lo-icon"
            to="/training"
            aria-label={t("titan.games")}
            title={t("titan.games")}
          >
            <ChevronLeft aria-hidden />
          </Link>
        )}
        {!match && <nav className="lo-tools" aria-label={t("trainingLastOrders.gameTools")}>
          {setup.configured && <PracticeButton prefix="lo" onStart={() => start(true)} />}
          <button
            type="button"
            className="lo-icon"
            onClick={() => setRules(true)}
            aria-label={t("trainingLastOrders.rules.title")}
            title={t("trainingLastOrders.rules.title")}
          >
            <CircleHelp aria-hidden />
          </button>
          {!isTV && document.fullscreenEnabled && (
            <button
              type="button"
              className="lo-icon"
              onClick={toggleScreen}
              aria-label={t(
                fullscreen
                  ? "trainingTicTacToe.actions.exitFullscreen"
                  : "trainingTicTacToe.actions.enterFullscreen",
              )}
            >
              {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
            </button>
          )}
        </nav>}

        {match ? (
          <Match
            key={match}
            tools={
              <MatchTools
                help={t("trainingLastOrders.rules.title")}
                onHelp={() => setRules(true)}
                fullscreen={fullscreen}
                onFullscreen={toggleScreen}
              />
            }
            players={setup.players.map((p, i) => ({ ...p, color: seatColors[i] }))}
            mode={mode}
            paused={rules}
            demo={demo}
            onRestart={() => start(demo)}
            onMenu={() => {
              setManualOverride(false);
              setMatch(0);
            }}
          />
        ) : (
          <>
            <Menu mode={mode} onSelect={setMode} onOpen={() => setup.configured ? start() : setLobby(true)} />
            <div className="lo-brand">
              <Logo />
            </div>
          </>
        )}

        {lobby && (
          <Lobby
            setup={setup}
            onClose={() => setLobby(false)}
            onStart={start}
            onFullscreen={!isTV && document.fullscreenEnabled && !fullscreen ? toggleScreen : undefined}
          />
        )}
        {rules && <Rules onClose={() => setRules(false)} />}
      </div>
    </AppLayout>
  );
}

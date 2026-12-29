import { MatchTools } from "@/features/party/MatchMenu";
import { isTV } from "@/tv";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, CircleHelp, Maximize, Minimize, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppLayout } from "@/components/AppLayout";
import { Logo } from "@/components/Logo";
import DartbotSetup from "@/components/training/DartbotSetup";
import PlayerNameField from "@/features/party/PlayerNameField";
import { setManualOverride } from "@/features/scoring/useBoard";
import usePartyPlayers, { type PartyPlayers } from "@/features/party/usePartyPlayers";
import { Artwork, Title } from "@/features/party/fourInARow/Artwork";
import { markColumn, startGame, type Side } from "@/features/party/fourInARow/game";
import Match from "@/features/party/fourInARow/Match";
import { Rules } from "@/features/party/fourInARow/Panels";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import "@/features/party/fourInARow/scene.css";
import "@/features/party/fourInARow/match.css";
import "@/features/party/fourInARow/responsive.css";

// A playable diagonal finish, using the same gravity and line as a live game.
const example = [1, 0, 3, 1, 1, 2, 2, 2, 2, 4, 3, 3, 3, 4, 4, 4, 6, 5, 5].reduce(
  markColumn,
  startGame(),
);

interface LobbyProps {
  setup: PartyPlayers;
  onStart: (demo?: boolean) => void;
  onFullscreen?: () => void;
}

function Lobby({ setup, onStart, onFullscreen }: LobbyProps) {
  const { t } = useTranslation();
  return (
    <section className="four-lobby">
      <div className="four-intro">
        <Title />
        <Artwork board={example.board} line={example.result} still />
      </div>
      <div className="four-setup">
        <h2>{t(setup.configured ? "match.players" : "trainingLastOrders.roster")}</h2>
        <p>{t("trainingFourInARow.intro")}</p>
        {!setup.configured && <DartbotSetup {...setup.dartbot} />}
        <form
          id="four-players"
          onSubmit={(event) => {
            event.preventDefault();
            if (!setup.error) onStart();
          }}
        >
          {setup.players.map((player, index) => {
            const label = t("trainingRedZone.setup.playerDefault", { index: index + 1 });
            return (
              <div key={player.id} className="four-player" data-side={index}>
                <span className="four-token" aria-hidden="true" />
                <PlayerNameField setup={setup} player={player} label={label} />
              </div>
            );
          })}
          {setup.error && <p role="alert">{setup.error}</p>}
        </form>
        <div className="four-launch">
          <button type="submit" className="pill" form="four-players" disabled={!!setup.error}>
            {t("trainingRedZone.setup.start")}
          </button>
          {onFullscreen && (
            <button
              type="button"
              className="ghost-pill"
              disabled={!!setup.error}
              aria-label={t("trainingLastOrders.setup.fullscreen")}
              title={t("trainingLastOrders.setup.fullscreen")}
              onClick={() => {
                onFullscreen();
                onStart();
              }}
            >
              <Maximize aria-hidden size={21} />
            </button>
          )}
        </div>
        {!isTV && (<button
          type="button"
          className="four-trial"
          onClick={() => onStart(true)}
          disabled={!!setup.error}
        >
          <Play aria-hidden size={16} /> {t("trainingLastOrders.setup.demo")}
        </button>)}
      </div>
    </section>
  );
}

export default function TrainingFourInARow() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingFourInARow");
  const [match, setMatch] = useState<{ id: number; starter: Side; demo: boolean } | null>(null);
  const [rules, setRules] = useState(false);
  const host = useRef(document.documentElement);
  const owned = useRef(false);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(host);
  useEffect(
    () => () => {
      setManualOverride(false);
      if (owned.current && document.fullscreenElement === document.documentElement)
        void document.exitFullscreen().catch(() => {});
    },
    [],
  );
  const toggle = () => {
    owned.current = !fullscreen;
    void toggleFullscreen();
  };
  const screenLabel = t(
    fullscreen
      ? "trainingTicTacToe.actions.exitFullscreen"
      : "trainingTicTacToe.actions.enterFullscreen",
  );
  const tools = (
    <>
      <button
        type="button"
        className="four-icon"
        aria-label={t("trainingLastOrders.rules.title")}
        title={t("trainingLastOrders.rules.title")}
        onClick={() => setRules(true)}
      >
        <CircleHelp aria-hidden />
      </button>
      {!isTV && document.fullscreenEnabled && (
        <button
          type="button"
          className="four-icon"
          aria-label={screenLabel}
          title={screenLabel}
          onClick={toggle}
        >
          {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
        </button>
      )}
    </>
  );
  return (
    <AppLayout hideNav>
      <div className="four-scene">
        <div aria-hidden className="four-backdrop" />
        {match ? (
          <Match
            key={match.id}
            players={setup.players}
            starter={match.starter}
            demo={match.demo}
            tools={
              <MatchTools
                help={t("trainingLastOrders.rules.title")}
                onHelp={() => setRules(true)}
                fullscreen={fullscreen}
                onFullscreen={toggle}
              />
            }
            paused={rules}
            onMenu={() => {
              setManualOverride(false);
              setMatch(null);
            }}
            onRestart={(alternate) =>
              setMatch({
                ...match,
                id: match.id + 1,
                starter: alternate ? (match.starter === 0 ? 1 : 0) : match.starter,
              })
            }
          />
        ) : (
          <>
            <Link
              className="four-icon four-back"
              to="/training"
              aria-label={t("titan.games")}
              title={t("titan.games")}
            >
              <ChevronLeft aria-hidden />
            </Link>
            <nav className="four-tools" aria-label={t("trainingLastOrders.gameTools")}>
              {tools}
            </nav>
            <Lobby
              setup={setup}
              onStart={(demo = false) => setMatch({ id: 1, starter: 0, demo })}
              onFullscreen={!isTV && document.fullscreenEnabled && !fullscreen ? toggle : undefined}
            />
            <div className="four-brand">
              <Logo />
            </div>
          </>
        )}
        {rules && <Rules onClose={() => setRules(false)} />}
      </div>
    </AppLayout>
  );
}

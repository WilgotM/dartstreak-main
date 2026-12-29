import { MatchTools } from "@/features/party/MatchMenu";
import { isTV } from "@/tv";
import PracticeButton from "@/features/party/PracticeButton";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, CircleHelp, Maximize, Minimize } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { local } from "@/lib/preferences";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import usePartyPlayers from "@/features/party/usePartyPlayers";
import { setManualOverride } from "@/features/scoring/useBoard";
import { sizes, levels, type Options } from "@/features/party/fleetHunter/fleet";
import Menu from "@/features/party/fleetHunter/Menu";
import Match from "@/features/party/fleetHunter/Match";
import { Lobby, Rules } from "@/features/party/fleetHunter/Panels";
import "@/features/party/fleetHunter/scene.css";
import "@/features/party/fleetHunter/radar.css";
import "@/features/party/fleetHunter/match.css";
import "@/features/party/fleetHunter/results.css";
import "@/features/party/fleetHunter/responsive.css";

function preferences(): Options {
  return {
    size: sizes.find((n) => String(n) === local.get("fleetHunter.size")) ?? 3,
    level: levels.find((d) => d === local.get("fleetHunter.level")) ?? "easy",
  };
}

export default function TrainingFleetHunter() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingFleetHunter");
  const [options, setOptions] = useState(preferences);
  const [lobby, setLobby] = useState(false);
  const [rules, setRules] = useState(false);
  const [match, setMatch] = useState<{ id: number; seed: number } | null>(null);
  const host = useRef(document.documentElement);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(host);
  const owned = useRef(false);
  useEffect(
    () => () => {
      setManualOverride(false);
      if (owned.current && document.fullscreenElement === document.documentElement)
        void document.exitFullscreen().catch(() => {});
    },
    [],
  );
  function toggle() {
    owned.current = !fullscreen;
    void toggleFullscreen();
  }
  const start = (manual = false) => {
    setManualOverride(manual);
    setup.remember();
    setLobby(false);
    deploy();
  };
  function deploy() {
    const seed = Math.floor(Math.random() * 4294967296);
    setMatch((current) => ({ id: (current?.id ?? 0) + 1, seed }));
  }
  function choose(next: Options) {
    setOptions(next);
    local.set("fleetHunter.level", next.level);
    local.set("fleetHunter.size", String(next.size));
  }
  const screenLabel = t(
    fullscreen
      ? "trainingTicTacToe.actions.exitFullscreen"
      : "trainingTicTacToe.actions.enterFullscreen",
  );
  const tools = (
    <>
      <button
        type="button"
        className="fh-icon"
        aria-label={t("trainingLastOrders.rules.title")}
        title={t("trainingLastOrders.rules.title")}
        onClick={() => setRules(true)}
      >
        <CircleHelp aria-hidden />
      </button>
      {!isTV && document.fullscreenEnabled && (
        <button
          type="button"
          className="fh-icon fh-fullscreen"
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
      <div className="fh-scene" data-stage={match ? "match" : "menu"}>
        {match ? (
          <Match
            key={match.id}
            players={setup.players}
            options={options}
            seed={match.seed}
            tools={
              <MatchTools
                help={t("trainingLastOrders.rules.title")}
                onHelp={() => setRules(true)}
                fullscreen={fullscreen}
                onFullscreen={toggle}
              />
            }
            paused={rules}
            onRestart={deploy}
            onMenu={() => {
              setManualOverride(false);
              setMatch(null);
            }}
          />
        ) : (
          <>
            <Link
              to="/training"
              className="fh-icon fh-back"
              aria-label={t("titan.games")}
              title={t("titan.games")}
            >
              <ChevronLeft aria-hidden />
            </Link>
            <nav className="fh-tools" aria-label={t("trainingLastOrders.gameTools")}>
              {setup.configured && <PracticeButton prefix="fh" onStart={() => start(true)} />}
              {tools}
            </nav>
            <Menu options={options} onChange={choose} onDeploy={() => setup.configured ? start() : setLobby(true)} />
          </>
        )}
        {lobby && (
          <Lobby
            setup={setup}
            onClose={() => setLobby(false)}
            onStart={start}
            onFullscreen={!isTV && document.fullscreenEnabled && !fullscreen ? toggle : undefined}
          />
        )}
        {rules && <Rules onClose={() => setRules(false)} />}
      </div>
    </AppLayout>
  );
}

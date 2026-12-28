import { isTV } from "@/tv";
import PracticeButton from "@/features/party/PracticeButton";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, CircleHelp, Maximize, Minimize } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppLayout } from "@/components/AppLayout";
import { Logo } from "@/components/Logo";
import usePartyPlayers from "@/features/party/usePartyPlayers";
import {
  difficulties,
  lengths,
  type Difficulty,
  type Length,
} from "@/features/party/miniGolf/courses";
import WorldCards from "@/features/party/miniGolf/WorldCards";
import { defaultTour, resolveTables } from "@/features/party/miniGolf/worlds";
import CoursePicker from "@/features/party/miniGolf/CoursePicker";
import { Lobby, Rules } from "@/features/party/miniGolf/Panels";
import Match from "@/features/party/miniGolf/Match";
import { preloadLandscape } from "@/features/party/miniGolf/landscape";
import { setManualOverride } from "@/features/scoring/useBoard";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import "@/features/party/miniGolf/scene.css";
import "@/features/party/miniGolf/field.css";
import "@/features/party/miniGolf/match.css";
import "@/features/party/miniGolf/responsive.css";
import "@/features/party/miniGolf/worlds.css";

function Sky() {
  return (
    <div aria-hidden className="mg-sky">
      {[1, 2, 3, 1, 2, 3, 1, 2, 3, 1].map((n, i) => (
        <img key={i} alt="" draggable={false} src={`/mini-golf/cloud${n}.webp`} />
      ))}
    </div>
  );
}

export default function TrainingMiniGolf() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingMiniGolf");
  const [length, setLength] = useState<Length>(5);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [picking, setPicking] = useState(false);
  const [tour, setTour] = useState(defaultTour);
  const [lobby, setLobby] = useState(false);
  const [rules, setRules] = useState(false);
  const [match, setMatch] = useState(0);
  const [round, setRound] = useState(defaultTour);
  const host = useRef(document.documentElement);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(host);
  const owned = useRef(false);
  useEffect(() => {
    void preloadLandscape();
    return () => {
      setManualOverride(false);
      if (owned.current && document.fullscreenElement === document.documentElement)
        void document.exitFullscreen().catch(() => {});
    };
  }, []);
  const toggle = () => {
    owned.current = !fullscreen;
    void toggleFullscreen();
  };
  const start = (manual = false) => {
    setManualOverride(manual);
    setup.remember();
    setLobby(false);
    setRound(resolveTables(tour));
    setMatch(1);
  };
  const help = (
    <button
      type="button"
      className="mg-icon"
      aria-label={t("trainingMiniGolf.rules.title")}
      title={t("trainingMiniGolf.rules.title")}
      onClick={() => setRules(true)}
    >
      <CircleHelp aria-hidden />
    </button>
  );
  const screenLabel = t(
    fullscreen
      ? "trainingTicTacToe.actions.exitFullscreen"
      : "trainingTicTacToe.actions.enterFullscreen",
  );
  const screen = !isTV && document.fullscreenEnabled && (
    <button
      type="button"
      className="mg-icon"
      onClick={toggle}
      aria-label={screenLabel}
      title={screenLabel}
    >
      {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
    </button>
  );
  return (
    <AppLayout hideNav>
      <div className="mg-scene" data-stage={match ? "match" : "menu"}>
        <Sky />
        {match ? (
          <Match
            key={match}
            players={setup.players}
            options={{ length, difficulty, tour: round }}
            tools={
              <>
                {help}
                {screen}
              </>
            }
            paused={rules}
            onRestart={(finished) => {
              if (finished) setRound(resolveTables(tour));
              setMatch((n) => n + 1);
            }}
            onMenu={() => {
              setManualOverride(false);
              setMatch(0);
            }}
          />
        ) : (
          <>
            <Link
              to="/training"
              className="mg-icon mg-back"
              title={t("titan.games")}
              aria-label={t("titan.games")}
            >
              <ChevronLeft aria-hidden />
            </Link>
            <nav className="mg-tools" aria-label={t("trainingLastOrders.gameTools")}>
              {setup.configured && <PracticeButton prefix="mg" onStart={() => start(true)} />}
              {help}
              {screen}
            </nav>
            <section className="mg-menu">
              <h1>
                <img
                  src="/mini-golf/logo.webp"
                  alt={t("trainingMiniGolf.title")}
                  draggable={false}
                />
              </h1>
              <div className="mg-choices">
                <div
                  role="group"
                  aria-label={t("trainingMiniGolf.setup.length")}
                  className="mg-length"
                >
                  {lengths.map((value) => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={value === length}
                      onClick={() => setLength(value)}
                    >
                      {t("trainingMiniGolf.holes", { count: value })}
                    </button>
                  ))}
                </div>
                <WorldCards key={length} length={length} tour={tour} onChange={setTour} />
                <button
                  type="button"
                  className="mg-pick"
                  aria-haspopup="dialog"
                  onClick={() => setPicking(true)}
                >
                  {t("trainingMiniGolf.setup.choose")}
                  <ChevronRight size={18} aria-hidden />
                </button>
                <h3>{t("trainingMiniGolf.setup.difficulty")}</h3>
                <div
                  role="group"
                  aria-label={t("trainingMiniGolf.setup.difficulty")}
                  className="mg-difficulty"
                >
                  {difficulties.map((option) => (
                    <button
                      type="button"
                      key={option}
                      aria-pressed={option === difficulty}
                      onClick={() => setDifficulty(option)}
                    >
                      {t(`trainingMiniGolf.difficulty.${option}.name`)}
                    </button>
                  ))}
                </div>
                <p aria-live="polite" className="mg-description">
                  {t(`trainingMiniGolf.difficulty.${difficulty}.hint`)}
                </p>
                <button type="button" className="mg-go" onClick={() => setup.configured ? start() : setLobby(true)}>
                  {t("trainingMiniGolf.setup.start")}
                </button>
              </div>
            </section>
            <div className="mg-brand">
              <Logo />
            </div>
          </>
        )}
        {picking && (
          <CoursePicker
            difficulty={difficulty}
            length={length}
            tour={tour}
            onClose={() => setPicking(false)}
            onSave={(next) => {
              setTour(next);
              setPicking(false);
            }}
          />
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

import { MatchTools } from "@/features/party/MatchMenu";
import { isTV } from "@/tv";
import PracticeButton from "@/features/party/PracticeButton";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  ChevronLeft,
  CircleHelp,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Logo } from "@/components/Logo";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import { local } from "@/lib/preferences";
import { setManualOverride } from "@/features/scoring/useBoard";
import usePartyPlayers from "@/features/party/usePartyPlayers";
import { difficulties, levels, lavaOrder, type Level } from "@/features/party/boardIsLava/game";
import { Lobby, Rules } from "@/features/party/boardIsLava/Panels";
import Match from "@/features/party/boardIsLava/Match";
import useLavaAudio from "@/features/party/boardIsLava/useLavaAudio";
import "@/features/party/boardIsLava/scene.css";
import "@/features/party/boardIsLava/match.css";
import "@/features/party/boardIsLava/responsive.css";

function Embers() {
  return (
    <div aria-hidden className="lava-embers">
      {Array.from({ length: 44 }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: ((i * 37) % 101) + "%",
              bottom: ((i * 17) % 95) - 12 + "%",
              animationDelay: -((i * 7.71) % 6) + "s",
              animationDuration: 3 + ((i * 1.48) % 4) + "s",
              "--wind": (i % 2 ? 1 : -1) * (14 + ((i * 7) % 74)) + "px",
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

interface MatchOptions {
  id: number;
  order: number[];
  practice: boolean;
}

export default function TrainingBoardIsLava() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingBoardIsLava");
  const [level, setLevel] = useState<Level>(
    () => difficulties.find((d) => d === local.get("lava.level")) ?? "novice",
  );
  const [lobby, setLobby] = useState(false);
  const [rules, setRules] = useState(false);
  const [match, setMatch] = useState<MatchOptions | null>(null);
  const recentStarts = useRef<number[] | null>(null);
  const host = useRef(document.documentElement);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(host);
  const owned = useRef(false);
  const playButton = useRef<HTMLButtonElement>(null);
  const audio = useLavaAudio();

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
  const open = () => {
    audio.prepare();
    audio.cue({ cue: "tap" });
    if (setup.configured) start();
    else setLobby(true);
    if (window.WebGL2RenderingContext)
      void import("@/features/party/boardIsLava/scene").catch(() => {});
  };
  const newMatch = (practice: boolean) => {
    const recent =
      recentStarts.current ?? local.get("lava.openings")?.split(",").map(Number) ?? [];
    const order = lavaOrder(recent);
    recentStarts.current = [order[0], ...recent.slice(0, 2)];
    local.set("lava.openings", recentStarts.current.join(","));
    setMatch({ id: (match?.id ?? 0) + 1, order, practice });
  };
  const start = (practice = false) => {
    audio.prepare();
    setManualOverride(practice);
    setup.remember();
    setLobby(false);
    newMatch(practice);
  };
  const screenLabel = t(
    fullscreen
      ? "trainingTicTacToe.actions.exitFullscreen"
      : "trainingTicTacToe.actions.enterFullscreen",
  );
  const help = t("trainingLastOrders.rules.title");
  const sound = audio.effects || audio.ambience;
  const tools = (
    <>
      <button
        type="button"
        className="lava-icon"
        title={help}
        aria-label={help}
        onClick={() => setRules(true)}
      >
        <CircleHelp aria-hidden />
      </button>
      {!isTV && document.fullscreenEnabled && (
        <button
          type="button"
          className="lava-icon"
          onClick={toggle}
          aria-label={screenLabel}
          title={screenLabel}
        >
          {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
        </button>
      )}
    </>
  );

  return (
    <AppLayout hideNav>
      <div className="lava-app" data-stage={match ? "match" : "menu"}>
        {match ? (
          <Match
            key={match.id}
            players={setup.players}
            level={level}
            order={match.order}
            practice={match.practice}
            audio={audio}
            tools={
              <MatchTools
                help={help}
                onHelp={() => setRules(true)}
                fullscreen={fullscreen}
                onFullscreen={toggle}
              />
            }
            paused={rules}
            onRestart={newMatch}
            onMenu={() => {
              setManualOverride(false);
              setMatch(null);
              requestAnimationFrame(() => playButton.current?.focus({ preventScroll: true }));
            }}
          />
        ) : (
          <>
            <Embers />
            <Link
              to="/training"
              className="lava-icon lava-back"
              aria-label={t("titan.games")}
              title={t("titan.games")}
            >
              <ChevronLeft aria-hidden />
            </Link>
            <nav className="lava-tools" aria-label={t("trainingLastOrders.gameTools")}>
              {setup.configured && <PracticeButton prefix="lava" onStart={() => start(true)} />}
              <button
                type="button"
                className="lava-icon"
                aria-label={t("trainingLastOrders.effects")}
                aria-pressed={sound}
                onClick={() => {
                  audio.setEffects(!sound);
                  audio.setAmbience(!sound);
                }}
              >
                {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
              </button>
              {tools}
            </nav>
            <section className="lava-menu">
              <h1>
                <img
                  src="/board-is-lava/title.webp"
                  alt={t("trainingBoardIsLava.title")}
                  draggable={false}
                />
              </h1>
              <p>{t("trainingBoardIsLava.intro")}</p>
              <div
                className="lava-levels"
                role="group"
                aria-label={t("trainingBoardIsLava.setup.level")}
              >
                {difficulties.map((option) => (
                  <button
                    type="button"
                    key={option}
                    aria-pressed={option === level}
                    onClick={() => {
                      setLevel(option);
                      local.set("lava.level", option);
                      audio.cue({ cue: "tap", rate: 1.28 - levels[option] * 0.11 });
                    }}
                  >
                    <span aria-hidden className="lava-gems">
                      {Array.from({ length: levels[option] }, (_, i) => (
                        <img key={i} src="/board-is-lava/heart.webp" draggable={false} alt="" />
                      ))}
                    </span>
                    <strong>{t("trainingBoardIsLava.setup." + option)}</strong>
                    <span>{t("trainingBoardIsLava.lives", { count: levels[option] })}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="pill lava-play" ref={playButton} onClick={open}>
                {t("trainingBoardIsLava.setup.start")} <ArrowRight aria-hidden />
              </button>
            </section>
            <div className="lava-brand">
              <Logo />
            </div>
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

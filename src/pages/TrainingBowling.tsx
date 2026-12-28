import { isTV } from "@/tv";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Maximize,
  Minimize,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Logo } from "@/components/Logo";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import usePartyPlayers from "@/features/party/usePartyPlayers";
import { setManualOverride } from "@/features/scoring/useBoard";
import { Lobby, Rules } from "@/features/party/bowling/Panels";
import Match from "@/features/party/bowling/Match";
import {
  difficulties,
  lengths,
  makeLanes,
  type Difficulty,
  type Length,
  type Lane,
} from "@/features/party/bowling/lane";
import { venues, type View } from "@/features/party/bowling/view";
import { useAlleySound } from "@/features/party/bowling/sound";
import "@/features/party/miniGolf/scene.css";
import "@/features/party/miniGolf/field.css";
import "@/features/party/miniGolf3d/scene.css";
import "@/features/party/bowling/bowling.css";

export default function TrainingBowling() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingBowling");
  const sound = useAlleySound();
  const [dialog, setDialog] = useState<"lobby" | "rules" | null>(null);
  const [preview, setPreview] = useState(0);
  const [length, setLength] = useState<Length>(5);
  const [difficulty, setDifficulty] = useState<Difficulty>("classic");
  const [match, setMatch] = useState<{ id: number; lanes: Lane[] } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const root = useRef(document.documentElement);
  const owned = useRef(false);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<View | null>(null);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(root);
  const venue = venues[preview];
  const close = () => setDialog(null);
  const toggle = () => {
    owned.current = !fullscreen;
    void toggleFullscreen();
  };
  const start = (practice = false) => {
    if (setup.error) return;
    if (sound.enabled) sound.audio.unlock();
    setManualOverride(practice);
    setup.remember();
    close();
    setMatch({ id: 1, lanes: makeLanes(length, difficulty) });
  };
  useLayoutEffect(() => {
    if (!match) scene.current = { mode: "menu", venue, easy: difficulty === "easy" };
  }, [match, venue, difficulty]);
  useEffect(() => {
    let stop: () => void;
    let cancelled = false;
    const fail = (reason: unknown) => {
      if (cancelled) return;
      console.error("Bowling 3D", reason);
      setStatus("failed");
    };
    void import("@/features/party/bowling/render")
      .then(({ mountBowling }) => {
        if (!cancelled)
          stop = mountBowling(
            host.current,
            () => scene.current,
            () => setStatus("ready"),
            fail,
          );
      })
      .catch(fail);
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [attempt]);
  useEffect(
    () => () => {
      setManualOverride(false);
      if (owned.current && document.fullscreenElement === document.documentElement)
        void document.exitFullscreen().catch(() => {});
    },
    [],
  );
  const fullLabel = t(
    fullscreen
      ? "trainingTicTacToe.actions.exitFullscreen"
      : "trainingTicTacToe.actions.enterFullscreen",
  );
  const soundLabel =
    t("trainingLastOrders.effects") +
    " · " +
    t(sound.enabled ? "trainingLastOrders.on" : "trainingLastOrders.off");
  const tools = (
    <>
      <button
        className="mg-icon"
        type="button"
        aria-label={soundLabel}
        title={soundLabel}
        aria-pressed={sound.enabled}
        onClick={sound.toggle}
      >
        {sound.enabled ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
      </button>
      <button
        className="mg-icon"
        type="button"
        aria-label={t("trainingBowling.rules.title")}
        title={t("trainingBowling.rules.title")}
        onClick={() => setDialog("rules")}
      >
        <CircleHelp aria-hidden />
      </button>
      {!isTV && document.fullscreenEnabled && (
        <button
          className="mg-icon"
          type="button"
          aria-label={fullLabel}
          title={fullLabel}
          onClick={toggle}
        >
          {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
        </button>
      )}
    </>
  );
  const cycle = (step: number) => setPreview((preview + step + venues.length) % venues.length);
  return (
    <AppLayout hideNav>
      <div
        className="mg-scene mg3 bowl"
        data-stage={match ? "match" : "menu"}
        onClickCapture={(e) => {
          if (
            sound.enabled &&
            e.target instanceof Element &&
            e.target.closest("button:not(.mg-shoot)")
          )
            sound.audio.play("tap", 0, 0.18);
        }}
      >
        <div className="mg3-canvas" ref={host} aria-hidden data-ready={status === "ready"} />
        {match ? (
          <Match
            key={match.id}
            scene={scene}
            venue={venue}
            players={setup.players}
            lanes={match.lanes}
            tools={tools}
            sound={sound}
            paused={!!dialog || status !== "ready"}
            onRestart={() =>
              setMatch({ ...match, id: match.id + 1, lanes: makeLanes(length, difficulty) })
            }
            onMenu={() => {
              setManualOverride(false);
              setMatch(null);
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
              {!isTV && setup.configured && (
                <button
                  type="button"
                  className="mg-icon"
                  title={t("trainingLastOrders.setup.demo")}
                  aria-label={t("trainingLastOrders.setup.demo")}
                  onClick={() => start(true)}
                >
                  <Play aria-hidden />
                </button>
              )}
              {tools}
            </nav>
            <section className="mg3-menu">
              <h1>
                <img
                  src="/bowling/logo.webp"
                  alt={t("trainingBowling.title")}
                  draggable={false}
                />
              </h1>
              <div className="mg-choices">
                <h2>{t("trainingBowling.setup.length")}</h2>
                <div
                  className="mg-difficulty"
                  role="group"
                  aria-label={t("trainingBowling.setup.length")}
                >
                  {lengths.map((n) => (
                    <button
                      type="button"
                      key={n}
                      aria-pressed={n === length}
                      onClick={() => setLength(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <h3>{t("trainingBowling.setup.difficulty")}</h3>
                <div
                  className="mg-difficulty"
                  role="group"
                  aria-label={t("trainingBowling.setup.difficulty")}
                >
                  {difficulties.map((d) => (
                    <button
                      type="button"
                      key={d}
                      aria-pressed={difficulty === d}
                      onClick={() => setDifficulty(d)}
                    >
                      {t("trainingBowling.setup." + d)}
                    </button>
                  ))}
                </div>
                <p className="mg-description">
                  {t("trainingBowling.setup." + difficulty + "Hint")}
                </p>
                <button
                  type="button"
                  className="mg-go bowl-play"
                  onClick={() => (setup.configured ? start() : setDialog("lobby"))}
                >
                  {t("trainingBowling.setup.start")}
                </button>
              </div>
            </section>
            <div className="mg3-tour">
              <button
                type="button"
                className="mg-icon"
                aria-label={t("trainingMiniGolf3d.previous")}
                onClick={() => cycle(-1)}
              >
                <ChevronLeft aria-hidden />
              </button>
              <div aria-live="polite">
                <span>
                  {t("trainingBowling.setup.venue", {
                    index: preview + 1,
                    length: venues.length,
                  })}
                </span>
                <strong>{t("trainingBowling.venue." + venue)}</strong>
              </div>
              <button
                type="button"
                className="mg-icon"
                aria-label={t("trainingMiniGolf3d.next")}
                onClick={() => cycle(1)}
              >
                <ChevronRight aria-hidden />
              </button>
            </div>
            <div className="mg-brand">
              <Logo />
            </div>
          </>
        )}
        {status === "loading" && (
          <div className="mg3-loading" role="status">
            {t("trainingBowling.loading")}
          </div>
        )}
        {dialog === "lobby" && (
          <Lobby
            setup={setup}
            onClose={close}
            onStart={start}
            onFullscreen={!isTV && document.fullscreenEnabled && !fullscreen ? toggle : undefined}
          />
        )}
        {dialog === "rules" && <Rules onClose={close} />}
        {status === "failed" && (
          <div className="mg-dimmer">
            <section className="mg-panel" role="alert">
              <h2>{t("trainingMiniGolf3d.graphics")}</h2>
              <p>{t("trainingMiniGolf3d.support")}</p>
              <button
                type="button"
                className="pill"
                onClick={() => {
                  setStatus("loading");
                  setAttempt((n) => n + 1);
                }}
              >
                {t("titan.retry")}
              </button>
              <Link className="ghost-pill" to="/training">
                {t("titan.games")}
              </Link>
            </section>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

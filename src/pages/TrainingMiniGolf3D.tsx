import { useMediaQuery } from "@/hooks/use-media-query";
import { isTV } from "@/tv";
import PracticeButton from "@/features/party/PracticeButton";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTVBack } from "@/features/party/useTVBack";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Maximize,
  Minimize,
  Flag,
  Users,
  CloudSun,
  Candy,
  TreePalm,
  Building2,
  Anchor,
  Bone,
  Blocks,
  FerrisWheel,
  Route,
} from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Logo } from "@/components/Logo";
import usePartyPlayers from "@/features/party/usePartyPlayers";
import { setManualOverride } from "@/features/scoring/useBoard";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import { Lobby, Panel } from "@/features/party/miniGolf/Panels";
import GolfMatch from "@/features/party/miniGolf/GolfMatch";
import { tours, adventure, type Tour } from "@/features/party/miniGolf3d/adventure";
import { startSkyGolf } from "@/features/party/miniGolf3d/game";
import type { View } from "@/features/party/miniGolf3d/camera";
import TourMenu from "@/features/party/miniGolf3d/TourMenu";
import { cover, choices } from "@/features/party/miniGolf3d/menu";
import CourseImage from "@/features/party/miniGolf3d/CourseImage";
import SkyField from "@/features/party/miniGolf3d/SkyField";
import "@/features/party/miniGolf/scene.css";
import "@/features/party/miniGolf/field.css";
import "@/features/party/miniGolf/match.css";
import "@/features/party/miniGolf/responsive.css";
import "@/features/party/miniGolf3d/scene.css";

const icons = {
  sky: CloudSun,
  candy: Candy,
  desert: TreePalm,
  neon: Building2,
  pirate: Anchor,
  jurassic: Bone,
  toybox: Blocks,
  carnival: FerrisWheel,
  adventure: Route,
};
function Rules({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel className="mg-rules" title={t("trainingMiniGolf.rules.title")} onClose={onClose}>
      {[
        "trainingMiniGolf3d.rules.aim",
        "trainingMiniGolf3d.rules.turn",
        "trainingMiniGolf3d.rules.ride",
        "trainingMiniGolf3d.rules.manual",
        "trainingMiniGolf.rules.correction",
      ].map((rule) => (
        <div key={rule}>
          <h3>{t(rule + ".title")}</h3>
          <p>{t(rule + ".body")}</p>
        </div>
      ))}
      <button type="button" className="pill" onClick={onClose}>
        {t("common.close")}
      </button>
    </Panel>
  );
}

export default function TrainingMiniGolf3D() {
  const { t } = useTranslation();
  const setup = usePartyPlayers("trainingMiniGolf3d");
  const [lobby, setLobby] = useState(false);
  const [rules, setRules] = useState(false);
  const [round, setRound] = useState(0);
  const navigate = useNavigate();
  const compact = useMediaQuery("(max-aspect-ratio: 23/20), (max-height: 480px)");
  const mobile = !isTV && compact;
  const [holes, showHoles] = useState(false);
  useTVBack(
    !round && !lobby && !rules
      ? () => (holes ? showHoles(false) : navigate("/training", { replace: true }))
      : null,
  );
  const [tour, setTour] = useState<Tour | "adventure">("sky");
  const courses = tour === "adventure" ? adventure : tours[tour];
  const title = (key: typeof tour) =>
    key === "adventure"
      ? t("trainingMiniGolf3d.adventure")
      : t("trainingMiniGolf.world." + key);
  const [preview, setPreview] = useState(2);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const root = useRef(document.documentElement);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<View | null>(null);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(root);
  const owned = useRef(false);
  const start = (manual = false) => {
    setManualOverride(manual);
    setup.remember();
    setLobby(false);
    setStatus("loading");
    setRound(1);
  };
  const toggle = () => {
    owned.current = !fullscreen;
    void toggleFullscreen();
  };
  const playing = round > 0;
  useEffect(() => {
    if (!playing) return;
    let stop: () => void;
    let cancelled = false;
    const fail = (error: unknown) => {
      if (cancelled) return;
      console.error("Mini Golf 3D", error);
      setStatus("failed");
    };
    void import("@/features/party/miniGolf3d/render")
      .then(({ mountSky }) => {
        if (cancelled) return;
        stop = mountSky(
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
  }, [attempt, playing]);
  useEffect(
    () => () => {
      setManualOverride(false);
      if (owned.current && document.fullscreenElement === document.documentElement)
        void document.exitFullscreen().catch(() => {});
    },
    [],
  );

  const screenLabel = t(
    fullscreen
      ? "trainingTicTacToe.actions.exitFullscreen"
      : "trainingTicTacToe.actions.enterFullscreen",
  );
  const tools = (
    <>
      <button
        type="button"
        className="mg-icon"
        aria-label={t("trainingMiniGolf.rules.title")}
        title={t("trainingMiniGolf.rules.title")}
        onClick={() => setRules(true)}
      >
        <CircleHelp aria-hidden />
      </button>
      {!isTV && document.fullscreenEnabled && (
        <button
          type="button"
          className="mg-icon"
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
      <div className="mg-scene mg3" data-tour={tour} data-stage={round ? "match" : "menu"}>
        {playing && <div className="mg3-canvas" ref={host} aria-hidden />}
        {round ? (
          <GolfMatch
            key={round}
            variant="trainingMiniGolf3d"
            start={() => startSkyGolf(setup.players, courses)}
            tools={tools}
            paused={rules || status !== "ready"}
            onRestart={() => setRound((n) => n + 1)}
            onMenu={() => {
              setManualOverride(false);
              setRound(0);
            }}
          >
            {(match) => <SkyField match={match} scene={scene} />}
          </GolfMatch>
        ) : (
          <>
            {!mobile ? (
              <TourMenu
                tour={tour}
                holes={holes}
                showHoles={showHoles}
                preview={preview}
                inspect={setPreview}
                select={(key) => {
                  setTour(key);
                  setPreview(cover(key));
                }}
                launch={() => (setup.configured ? start() : setLobby(true))}
              />
            ) : (
              <CourseImage tour={tour} preview={preview} />
            )}
            <Link
              to="/training"
              className="mg-icon mg-back"
              title={t("titan.games")}
              aria-label={t("titan.games")}
            >
              <ChevronLeft aria-hidden />
            </Link>
            <nav className="mg-tools" aria-label={t("trainingLastOrders.gameTools")}>
              {setup.configured && (
                <PracticeButton prefix="mg" onStart={() => start(true)} />
              )}
              {tools}
            </nav>
            {mobile && (
              <>
                <section className="mg3-menu">
                  <h1>
                    <img
                      src="/mini-golf-3d/logo.webp"
                      alt={t("trainingMiniGolf3d.title")}
                      draggable={false}
                    />
                  </h1>
                  <div className="mg-choices">
                    <div
                      className="mg3-worlds"
                      role="group"
                      aria-label={t("trainingMiniGolf.setup.world")}
                    >
                      {choices.map((key) => {
                        const Icon = icons[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            data-choice={key}
                            aria-pressed={key === tour}
                            title={title(key)}
                            aria-label={title(key)}
                            onClick={() => {
                              setTour(key);
                              setPreview(cover(key));
                            }}
                          >
                            <Icon aria-hidden strokeWidth={2.55} />
                          </button>
                        );
                      })}
                    </div>
                    <h2 aria-live="polite">{title(tour)}</h2>
                    <p>
                      <span>
                        <Flag size={17} fill="currentColor" aria-hidden />
                        {t("trainingMiniGolf.holes", { count: courses.length })}
                      </span>
                      <span>
                        <Users size={19} aria-hidden />
                        {t("trainingMiniGolf3d.setup.count")}
                      </span>
                    </p>
                    <button
                      type="button"
                      className="mg-go"
                      onClick={() => (setup.configured ? start() : setLobby(true))}
                    >
                      {t("trainingMiniGolf.setup.start")}
                    </button>
                  </div>
                </section>
                <div className="mg3-tour">
                  <button
                    type="button"
                    className="mg-icon"
                    aria-label={t("trainingMiniGolf3d.previous")}
                    onClick={() =>
                      setPreview((n) => (n + courses.length - 1) % courses.length)
                    }
                  >
                    <ChevronLeft aria-hidden />
                  </button>
                  <div aria-live="polite">
                    <span>
                      {tour === "adventure"
                        ? t("trainingMiniGolf.world." + courses[preview].world)
                        : t("trainingMiniGolf3d.preview", { number: preview + 1 })}{" "}
                      · {t("trainingMiniGolf3d.par", { count: courses[preview].par })}
                    </span>
                    <strong>
                      {t("trainingMiniGolf3d.course." + courses[preview].name)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="mg-icon"
                    aria-label={t("trainingMiniGolf3d.next")}
                    onClick={() => setPreview((n) => (n + 1) % courses.length)}
                  >
                    <ChevronRight aria-hidden />
                  </button>
                </div>
                <div className="mg-brand">
                  <Logo />
                </div>
              </>
            )}
          </>
        )}
        {playing && status === "loading" && (
          <div className="mg3-loading" role="status">
            {t("trainingMiniGolf3d.loading")}
          </div>
        )}
        {lobby && (
          <Lobby
            setup={setup}
            onClose={() => setLobby(false)}
            onStart={start}
            onFullscreen={
              !isTV && document.fullscreenEnabled && !fullscreen ? toggle : undefined
            }
          />
        )}
        {rules && <Rules onClose={() => setRules(false)} />}
        {playing && status === "failed" && (
          <div className="mg-dimmer">
            <section className="mg-panel" role="alert">
              <h2>{t("trainingMiniGolf3d.graphics")}</h2>
              <p>{t("trainingMiniGolf3d.support")}</p>
              <button
                className="pill"
                type="button"
                onClick={() => {
                  setStatus("loading");
                  setAttempt((n) => n + 1);
                }}
              >
                {t("titan.retry")}
              </button>
              <Link className="ghost-pill" to="/training/mini-golf">
                {t("trainingMiniGolf.title")}
              </Link>
              <Link className="text-action" to="/training">
                {t("titan.games")}
              </Link>
            </section>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, CircleHelp, Maximize, Minimize, Play, Volume2, VolumeX } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Logo } from "@/components/Logo";
import useGameFullscreen from "@/hooks/useGameFullscreen";
import { isTV } from "@/tv";
import { BoardControls } from "@/features/scoring/BoardControls";
import { setManualOverride, useBoardState } from "@/features/scoring/useBoard";
import usePartyPlayers from "@/features/party/usePartyPlayers";
import PartyRoster from "@/features/party/PartyRoster";
import { useTVBack } from "@/features/party/useTVBack";
import { lengths, modes, startGame, type Game, type Length, type Mode } from "@/features/party/curling/game";
import { Panel, Rules } from "@/features/party/curling/Panels";
import Match from "@/features/party/curling/Match";
import { useRinkSound } from "@/features/party/curling/sound";
import { colours, type View } from "@/features/party/curling/view";
import "@/features/party/curling/curling.css";

// Keep left/right inside the active row. The back button is much closer
// to the options below it than to the other tools across the TV header.
function moveInMenu(event: KeyboardEvent<HTMLDivElement>) {
  if (!isTV || event.defaultPrevented || !(event.target instanceof HTMLElement)) return;
  const row = event.target.closest(".curl-bar, [role=group]");
  if (!row) return;
  const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
  if (!delta) return;
  event.preventDefault();
  const buttons = Array.from(row.querySelectorAll<HTMLElement>("button:enabled, a[href]"));
  buttons[buttons.indexOf(event.target) + delta]?.focus({ preventScroll: true });
}

function Connection({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const board = useBoardState();
  if (board.mode !== "board") return null;
  return (
    <button type="button" className="curl-connection" onClick={onOpen}>
      <i data-live={board.status === "ready"} />
      {t("scoring.name")}<span>{t("scoring." + board.status)}</span>
    </button>
  );
}

function Practice({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation();
  const board = useBoardState();
  return board.mode === "board" && (
    <button className="curl-practice" type="button" onClick={onStart}>
      {t("trainingLastOrders.setup.demo")}
    </button>
  );
}

export default function TrainingCurling() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setup = usePartyPlayers("trainingCurling");
  const sound = useRinkSound();
  const [length, setLength] = useState<Length>(3);
  const [mode, setMode] = useState<Mode>("party");
  const [match, setMatch] = useState<{ game: Game; id: number } | null>(null);
  const [dialog, setDialog] = useState<"lobby" | "rules" | "board" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<View | null>({ mode: "menu" });
  const root = useRef(document.documentElement);
  const owned = useRef(false);
  const { fullscreen, toggleFullscreen } = useGameFullscreen(root);
  const toggle = () => {
    owned.current = !fullscreen;
    void toggleFullscreen();
  };
  const close = () => setDialog(null);
  const leave = () => navigate("/training", { replace: true });
  const help = () => setDialog("rules");
  const start = (practice = false) => {
    if (setup.error) return;
    if (sound.enabled) sound.audio.unlock();
    setManualOverride(practice);
    setup.remember();
    close();
    setMatch({ id: 1, game: startGame(setup.players, length, mode) });
  };
  useTVBack(!match && !dialog ? leave : null);
  useLayoutEffect(() => {
    if (!match) scene.current = { mode: "menu" };
  }, [match]);
  useEffect(() => {
    let stop: () => void;
    let cancelled = false;
    const fail = () => { if (!cancelled) setStatus("failed"); };
    void import("@/features/party/curling/render")
      .then(({ mountCurling }) => {
        if (!cancelled)
          stop = mountCurling(host.current, () => scene.current, () => setStatus("ready"), fail);
      })
      .catch(fail);
    return () => { cancelled = true; stop?.(); };
  }, [attempt]);
  useEffect(() => () => {
    setManualOverride(false);
    if (owned.current && document.fullscreenElement === document.documentElement)
      void document.exitFullscreen().catch(() => {});
  }, []);

  const soundLabel = t("trainingLastOrders.effects") + " · " +
    t(sound.enabled ? "trainingLastOrders.on" : "trainingLastOrders.off");
  const fullLabel = t(fullscreen ? "trainingTicTacToe.actions.exitFullscreen" : "trainingTicTacToe.actions.enterFullscreen");
  const helpLabel = t("trainingCurling.rules.title");

  return (
    <AppLayout hideNav>
      <div className="curl" data-stage={match ? "match" : "menu"}>
        <div className="curl-canvas" ref={host} aria-hidden data-ready={status === "ready"} />
        {match ? (
          <Match
            key={match.id}
            initial={match.game}
            scene={scene}
            paused={!!dialog || status !== "ready"}
            sound={sound}
            onHelp={help}
            fullscreen={fullscreen}
            onFullscreen={toggle}
            onRestart={() => setMatch({ ...match, id: match.id + 1 })}
            onMenu={() => { setManualOverride(false); setMatch(null); }}
          />
        ) : (
          <div className="curl-menu" onKeyDown={moveInMenu}>
            <header className="curl-bar">
              <Link to="/training" className="curl-icon" aria-label={t("titan.games")} title={t("titan.games")}>
                <ChevronLeft aria-hidden />
              </Link>
              <Logo />
              <nav aria-label={t("trainingLastOrders.gameTools")}>
                <Connection onOpen={() => setDialog("board")} />
                <button type="button" className="curl-icon" title={soundLabel} aria-label={soundLabel}
                  aria-pressed={sound.enabled} onClick={sound.toggle}>
                  {sound.enabled ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
                </button>
                <button type="button" className="curl-icon" title={helpLabel} aria-label={helpLabel} onClick={help}>
                  <CircleHelp aria-hidden />
                </button>
                {!isTV && document.fullscreenEnabled && (
                  <button type="button" className="curl-icon" title={fullLabel} aria-label={fullLabel} onClick={toggle}>
                    {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
                  </button>
                )}
              </nav>
            </header>
            <section className="curl-setup">
              <h1><img src="/curling/logo.webp" alt={t("trainingCurling.title")} draggable={false} /></h1>
              <div className="curl-options">
                <h2>{t("trainingCurling.setup.length")}</h2>
                <div role="group" aria-label={t("trainingCurling.setup.length")}>
                  {lengths.map((n) => (
                    <button key={n} type="button" aria-pressed={length === n} onClick={() => setLength(n)}>{n}</button>
                  ))}
                </div>
                <h2>{t("trainingCurling.setup.mode")}</h2>
                <div role="group" aria-label={t("trainingCurling.setup.mode")}>
                  {modes.map((value) => (
                    <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>
                      {t("trainingCurling.setup." + value)}
                    </button>
                  ))}
                </div>
                <p aria-live="polite">{t("trainingCurling.setup." + mode + "Hint")}</p>
                <button className="pill curl-go" type="button" data-tv-autofocus
                  onClick={() => setup.configured ? start() : setDialog("lobby")}>
                  <Play size={22} fill="currentColor" aria-hidden />{t("trainingCurling.setup.launch")}
                </button>
                {!isTV && setup.configured && <Practice onStart={() => start(true)} />}
              </div>
            </section>
          </div>
        )}
        {status === "loading" && <div className="curl-loading" role="status">{t("trainingCurling.loading")}</div>}
        {dialog === "rules" && <Rules onClose={close} />}
        {dialog === "board" && <BoardControls onClose={close} />}
        {dialog === "lobby" && (
          <Panel title={t("trainingLastOrders.roster")} onClose={close}>
            <PartyRoster prefix="curl" colours={colours} setup={setup} onStart={start}
              onFullscreen={!isTV && document.fullscreenEnabled && !fullscreen ? toggle : undefined} />
          </Panel>
        )}
        {status === "failed" && (
          <Panel title={t("trainingMiniGolf3d.graphics")} onClose={leave}>
            <p>{t("trainingMiniGolf3d.support")}</p>
            <button type="button" className="pill" data-tv-autofocus onClick={() => {
              setStatus("loading"); setAttempt((n) => n + 1);
            }}>{t("titan.retry")}</button>
            <Link to="/training" className="ghost-pill">{t("titan.games")}</Link>
          </Panel>
        )}
      </div>
    </AppLayout>
  );
}

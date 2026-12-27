import { BoardFallback } from "@/features/scoring/BoardFallback";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  Maximize,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import DartbotBoardScene from "@/components/training/DartbotBoardScene";
import X01Setup from "@/components/training/X01Setup";
import X01Scoreboard from "@/components/training/X01Scoreboard";
import X01ScoreInput from "@/components/training/X01ScoreInput";
import usePartyNames from "@/features/party/usePartyNames";
import BullOff from "@/features/x01/BullOff";
import Finish from "@/features/x01/Finish";
import useDartsAudio from "@/hooks/useDartsAudio";
import useX01Caller from "@/hooks/useX01Caller";
import useX01Fullscreen from "@/hooks/useX01Fullscreen";
import useX01Match, { X01_FLIGHT_MS } from "@/hooks/useX01Match";
import { DEFAULT_X01_SETTINGS, type X01Match } from "@/lib/x01Match";
import "@/features/x01/arena.css";

const NO_DANGER = new Set<number>();

export default function X01Arena({
  initialPlayerName = "",
}: {
  initialPlayerName?: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const host = useRef<HTMLDivElement>(null);
  const { fullscreen, toggleFullscreen, exitFullscreen } =
    useX01Fullscreen(host);
  const roster = usePartyNames();
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_X01_SETTINGS,
    levelId: roster.group.botLevelId ?? DEFAULT_X01_SETTINGS.levelId,
  }));
  const [nameDraft, setNameDraft] = useState<string>();
  const [bull, setBull] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const pausedBeforeLeave = useRef(false);
  const game = useX01Match(() => audio.hit());
  const { match, paused, setPaused } = game;
  const playing = !!match || bull;
  const final = match?.phase === "matchEnd";
  const finishedLeg = match?.phase === "legEnd" || final;
  const audioEnabled = playing && settings.sound && !paused;
  const audio = useDartsAudio(audioEnabled);
  const { cheer } = audio;
  const lastCheer = useRef<X01Match | null>(null);
  const playerName = nameDraft ?? roster.names[0] ?? initialPlayerName;
  const name = playerName.trim() || t("x01.you");

  useX01Caller(
    match,
    audioEnabled && settings.caller === "russ-bray",
    audio.playClip,
  );
  useEffect(() => {
    if (!playing || final) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [final, playing]);
  useEffect(() => {
    if (!match || match === lastCheer.current) return;
    if (
      finishedLeg ||
      (match.phase === "visitEnd" && match.visitScore === 180)
    ) {
      lastCheer.current = match;
      cheer();
    }
  }, [cheer, finishedLeg, match]);

  const start = () => {
    // Unlock the local sound context from the actual Start gesture.
    if (settings.sound) audio.enable();
    if (settings.starter === "bull") {
      game.reset();
      setBull(true);
    } else {
      const first =
        settings.starter === "random"
          ? Math.random() < 0.5
            ? "human"
            : "bot"
          : settings.starter;
      game.start(settings, first);
    }
  };
  const toggleSound = () => {
    if (!settings.sound && !paused) audio.enable();
    setSettings({ ...settings, sound: !settings.sound });
  };
  const togglePause = () => {
    if (paused && settings.sound) audio.enable();
    setPaused(!paused);
  };
  const back = () => navigate("/training");
  const askLeave = async () => {
    if (final) {
      await exitFullscreen();
      back();
      return;
    }
    pausedBeforeLeave.current = paused;
    setPaused(true);
    // The confirmation is portalled to the document, outside the fullscreen element.
    await exitFullscreen();
    setLeaving(true);
  };
  const dismissLeave = (open: boolean) => {
    setLeaving(open);
    if (!open) setPaused(pausedBeforeLeave.current);
  };

  if (!playing) {
    return (
      <AppLayout key="setup">
        <X01Setup
          settings={settings}
          onChange={setSettings}
          onStart={start}
          onBack={back}
          playerName={playerName}
          group={roster}
          onNameChange={setNameDraft}
        />
      </AppLayout>
    );
  }

  return (
    <AppLayout key="arena" hideNav>
      <div ref={host} className="x01-arena" data-paused={paused}>
        <header className="x01-toolbar">
          <button
            type="button"
            className="circle-button"
            aria-label={t("common.back")}
            onClick={askLeave}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <div className="x01-round-title">
            <strong>X01</strong>
            <span>
              {bull
                ? t("x01.bullOff")
                : final
                  ? t("x01.matchOver")
                  : t("x01.legNumber", { number: match.legNumber })}
            </span>
          </div>
          {!final && (
            <button
              type="button"
              className="circle-button"
              aria-label={t(paused ? "x01.resume" : "x01.pause")}
              onClick={togglePause}
            >
              {paused ? (
                <Play aria-hidden="true" />
              ) : (
                <Pause aria-hidden="true" />
              )}
            </button>
          )}
          <button
            type="button"
            className="circle-button"
            aria-label={t(settings.sound ? "x01.mute" : "x01.unmute")}
            aria-pressed={settings.sound}
            onClick={toggleSound}
          >
            {settings.sound ? (
              <Volume2 aria-hidden="true" />
            ) : (
              <VolumeX aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className="circle-button"
            aria-label={t(fullscreen ? "x01.exitFullscreen" : "x01.fullscreen")}
            onClick={toggleFullscreen}
          >
            {fullscreen ? (
              <Minimize aria-hidden="true" />
            ) : (
              <Maximize aria-hidden="true" />
            )}
          </button>
        </header>

        <div className="x01-session" hidden={paused && !final}>
          <div className="x01-board-controls">
            <BoardFallback />
          </div>
          {bull && (
            <BullOff
              playerName={name}
              levelId={settings.levelId}
              paused={paused}
              onImpact={audio.hit}
              onStart={(first) => {
                game.start(settings, first);
                setBull(false);
              }}
            />
          )}
          {match && (
            <div className="x01-game" data-final={final}>
              {!final && <X01Scoreboard match={match} playerName={name} />}
              <X01ScoreInput
                match={match}
                disabled={paused}
                boardReady={game.boardReady}
                waiting={game.waiting}
                canUndo={game.canUndo}
                onDarts={game.humanDarts}
                onBust={game.bust}
                onUndo={game.undo}
              />
              {!finishedLeg && match.current === "bot" && (
                <figure
                  className="x01-bot-board"
                  aria-label={t("x01.broadcastBoard")}
                >
                  <DartbotBoardScene
                    broadcast
                    darts={game.botDarts}
                    dangerNumbers={NO_DANGER}
                    color="var(--mint)"
                    flightMs={X01_FLIGHT_MS}
                  />
                </figure>
              )}
              {finishedLeg && (
                <Finish
                  match={match}
                  playerName={name}
                  waiting={game.waiting}
                  onAdvance={game.advance}
                  onRematch={start}
                  onUndo={game.undo}
                  canUndo={game.canUndo}
                  onSettings={async () => {
                    await exitFullscreen();
                    game.reset();
                  }}
                />
              )}
            </div>
          )}
        </div>

        {paused && !leaving && !final && (
          <section className="x01-paused" aria-labelledby="x01-pause-title">
            <h1 className="page-title" id="x01-pause-title">
              {t("x01.paused")}
            </h1>
            <p>{t("x01.pauseDescription")}</p>
            <button
              type="button"
              className="pill"
              onClick={togglePause}
              autoFocus
            >
              <Play size={18} aria-hidden="true" />
              {t("x01.resume")}
            </button>
          </section>
        )}

        <AlertDialog open={leaving} onOpenChange={dismissLeave}>
          <AlertDialogContent className="x01-confirm">
            <AlertDialogHeader>
              <AlertDialogTitle>{t("x01.leaveTitle")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("x01.leaveDescription")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("x01.keepPlaying")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  game.reset();
                  back();
                }}
              >
                {t("x01.leaveMatch")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AppLayout>
  );
}

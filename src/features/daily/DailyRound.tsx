import { BoardFallback } from "@/features/scoring/BoardFallback";
import { useBoard } from "@/features/scoring/useBoard";
import { useEffect, useRef, useState, type RefCallback } from "react";
import {
  Check,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Undo2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import BoardMark from "@/features/daily/BoardMark";
import ScorePad from "@/features/daily/ScorePad";
import useDailyRound, {
  DART_COUNT,
  ROUND_SECONDS,
  type CompleteRound,
} from "@/features/daily/useDailyRound";
import { cn } from "@/lib/utils";

interface DailyRoundProps {
  boardOnly?: boolean;
  videoPath?: string;
  videoRef: RefCallback<HTMLVideoElement>;
  stopRecording: () => Promise<Blob | null>;
  onComplete: CompleteRound;
  onCancel?: () => void;
  onExpire: () => void;
}

function Countdown({ seconds }: { seconds: number }) {
  const { t } = useTranslation();
  return (
    <div
      className="daily-clock"
      role="timer"
      aria-label={t("match.timeRemaining")}
      data-low={seconds <= 60}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="10" cy="10" r="8" stroke="var(--hairline)" />
        <circle
          cx="10"
          cy="10"
          r="8"
          stroke="currentColor"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - seconds / ROUND_SECONDS}
          transform="rotate(-90 10 10)"
          strokeLinecap="round"
        />
      </svg>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </div>
  );
}

function Visits({ scores, review }: { scores: number[]; review?: boolean }) {
  const { t } = useTranslation();
  return (
    <ol className={cn("daily-visits", review && "daily-visits-full")}>
      {[0, 3, 6].map((start) => {
        const visit = scores.slice(start, start + 3);
        return (
          <li key={start}>
            {review && (
              <span className="daily-range" aria-hidden="true">
                {start + 1}–{start + 3}
              </span>
            )}
            <div className="daily-darts">
              {[start, start + 1, start + 2].map((index) => (
                <span key={index} data-next={scores.length === index}>
                  <span className="sr-only">
                    {t("trainingDartbot.dart", { index: index + 1 })}{" "}
                  </span>
                  {scores[index] ?? <i aria-hidden="true" />}
                </span>
              ))}
            </div>
            <strong>
              <span className="sr-only">{t("dartControls.visitScore")} </span>
              {visit.length
                ? visit.reduce((sum, score) => sum + score, 0)
                : "–"}
            </strong>
          </li>
        );
      })}
    </ol>
  );
}

function Review({
  scores,
  stage,
  submit,
  undo,
}: Pick<
  ReturnType<typeof useDailyRound>,
  "scores" | "stage" | "submit" | "undo"
>) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const retry = stage === "uploadFailed" || stage === "saveFailed";
  const busy = stage === "uploading" || stage === "saving";
  const saved = stage === "saved";
  const button = retry
    ? t("throwInput.tryAgain")
    : stage === "uploading"
      ? t("daily.uploading")
      : stage === "saving"
        ? t("daily.saving")
        : t("daily.submit");

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section className="daily-review" aria-labelledby="daily-review-heading">
      <h2
        id="daily-review-heading"
        tabIndex={-1}
        ref={heading}
        aria-live="polite"
      >
        {saved ? t("league.todaysPoints") : t("daily.review")}
      </h2>
      <Visits scores={scores} review />
      {retry && (
        <p role="alert">
          {stage === "uploadFailed"
            ? t("daily.uploadFailed")
            : t("daily.saveFailed")}
        </p>
      )}
      {!saved && (
        <div className="daily-review-actions">
          {stage === "editing" && (
            <button
              type="button"
              className="ghost-pill"
              onClick={undo}
              aria-label={t("dartControls.undo")}
              title={t("dartControls.undo")}
            >
              <Undo2 aria-hidden="true" size={21} />
            </button>
          )}
          <button
            type="button"
            className="pill"
            onClick={submit}
            disabled={busy}
            aria-live="polite"
          >
            {busy ? (
              <LoaderCircle
                aria-hidden="true"
                className="daily-spin"
                size={19}
              />
            ) : (
              <Check aria-hidden="true" size={19} />
            )}
            {button}
          </button>
        </div>
      )}
    </section>
  );
}

export default function DailyRound(props: DailyRoundProps) {
  const { t } = useTranslation();
  const round = useDailyRound(props);
  const { scores, stage, seconds } = round;
  const [leaving, setLeaving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const camera = props.videoPath && stage === "editing";
  const completed = scores.length === DART_COUNT;
  const { automatic } = useBoard({
    enabled: !leaving && !completed && stage === "editing",
    onDart: (dart) => round.record(dart.score),
  });
  const total = scores.reduce((sum, score) => sum + score, 0);
  const busy = stage === "saving" || stage === "uploading";
  const hasProgress = scores.length > 0 && stage !== "saved";
  const dart = t("trainingDartbot.dart", {
    index: Math.min(scores.length + 1, DART_COUNT),
  });
  const exit = () => (hasProgress ? setLeaving(true) : props.onCancel?.());

  useEffect(() => {
    if (!hasProgress && !camera) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasProgress, camera]);

  useEffect(() => {
    if (!expanded) return;
    const collapse = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setExpanded(false);
    };
    window.addEventListener("keydown", collapse);
    return () => window.removeEventListener("keydown", collapse);
  }, [expanded]);

  return (
    <div className="daily-session" data-expanded={expanded}>
      <header className="daily-session-header">
        {props.onCancel && (
          <button
            type="button"
            className="circle-button"
            onClick={exit}
            disabled={busy}
            aria-label={t("common.close")}
          >
            <X size={21} aria-hidden="true" />
          </button>
        )}
        <h1>
          {dart} <span>/ {DART_COUNT}</span>
        </h1>
        {stage === "editing" && <Countdown seconds={seconds} />}
      </header>

      <div className="daily-workspace">
        <div className="daily-overview">
          <div className="daily-hero">
            <div className="daily-total" aria-live="polite" aria-atomic="true">
              <span>{t("league.total")}</span>
              <strong>{total}</strong>
              <span className="sr-only">{dart}</span>
            </div>
            {camera ? (
              <div className="daily-camera">
                <video
                  ref={props.videoRef}
                  muted
                  autoPlay
                  playsInline
                  aria-label={t("daily.recording")}
                />
                <span
                  className="daily-camera-light"
                  title={t("daily.recording")}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  className="circle-button"
                  onClick={() => setExpanded(!expanded)}
                  aria-expanded={expanded}
                  aria-label={
                    expanded ? t("daily.collapse") : t("daily.expand")
                  }
                >
                  {expanded ? (
                    <Minimize2 size={17} aria-hidden="true" />
                  ) : (
                    <Maximize2 size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
            ) : (
              <BoardMark multiplier={round.multiplier} />
            )}
          </div>
          {!completed && <Visits scores={scores} />}
        </div>

        {completed ? (
          <Review
            scores={scores}
            stage={stage}
            submit={round.submit}
            undo={round.undo}
          />
        ) : automatic || props.boardOnly ? (
          <section className="daily-pad items-center justify-items-center">
            <BoardFallback daily required={props.boardOnly} />
            <button
              type="button"
              className="ghost-pill"
              disabled={!scores.length}
              onClick={round.undo}
            >
              <Undo2 size={18} aria-hidden />
              {t("dartControls.undo")}
            </button>
          </section>
        ) : (
          <ScorePad
            multiplier={round.multiplier}
            setMultiplier={round.setMultiplier}
            record={round.record}
            undo={round.undo}
            canUndo={scores.length > 0}
            inactive={leaving || expanded}
          />
        )}
      </div>

      <AlertDialog open={leaving} onOpenChange={setLeaving}>
        <AlertDialogContent className="daily-discard">
          <AlertDialogTitle>{t("daily.discardTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("daily.discardHint")}
          </AlertDialogDescription>
          <div>
            <AlertDialogCancel className="pill">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction className="ghost-pill" onClick={props.onCancel}>
              {t("daily.discard")}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

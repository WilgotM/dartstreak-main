import { useCallback, useState } from "react";
import { LoaderCircle, Timer, Video, VideoOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCamera } from "@/hooks/useCamera";
import BoardMark from "@/features/daily/BoardMark";
import DailyRound from "@/features/daily/DailyRound";
import type { CompleteRound } from "@/features/daily/useDailyRound";
import "@/features/daily/daily.css";

interface ThrowInputProps {
  onComplete: CompleteRound;
  onCancel?: () => void;
  leagueId: string;
  userId: string;
  throwDate: string;
  leagueTimezone?: string;
  cameraRequired?: boolean;
  boardOnly?: boolean;
}

export default function ThrowInput(props: ThrowInputProps) {
  // A change of player, league or verification policy starts a fresh attempt.
  const key = `${props.leagueId}/${props.userId}/${props.cameraRequired ?? true}`;
  return <Attempt key={key} {...props} />;
}

function Attempt({
  leagueId,
  userId,
  throwDate,
  cameraRequired = true,
  boardOnly,
  onComplete,
  onCancel,
}: ThrowInputProps) {
  const { t } = useTranslation();
  const camera = useCamera();
  const { discardRecording, cameraError, status } = camera;
  const [expired, setExpired] = useState(false);
  // Keep the league day from Start, including across midnight and retries.
  const [videoPath] = useState(() =>
    cameraRequired ? `${leagueId}/${userId}/${throwDate}.webm` : undefined,
  );

  const expire = useCallback(() => {
    discardRecording();
    setExpired(true);
  }, [discardRecording]);

  const cancel =
    onCancel &&
    (() => {
      discardRecording();
      onCancel();
    });

  const requesting = status === "requesting";
  const ready =
    !cameraRequired ||
    status === "recording" ||
    status === "stopping" ||
    status === "finished";
  const start = () => {
    setExpired(false);
    if (cameraRequired) void camera.startRecording();
  };

  if (ready && !expired) {
    return (
      <main className="daily-entry">
        <DailyRound
          boardOnly={boardOnly}
          videoPath={videoPath}
          videoRef={camera.videoRef}
          stopRecording={camera.stopRecording}
          onComplete={onComplete}
          onCancel={cancel}
          onExpire={expire}
        />
      </main>
    );
  }

  const errors = {
    denied: t("remoteCamera.permissionDenied"),
    missing: t("remoteCamera.noCamera"),
    busy: t("remoteCamera.cameraInUse"),
    insecure: t("remoteCamera.httpsRequired"),
    unsupported: t("daily.unsupported"),
    failed: t("remoteCamera.cameraError"),
    interrupted: t("daily.interrupted"),
  };
  const problem = expired || !!cameraError;
  const label = requesting
    ? t("throwInput.startingCamera")
    : problem
      ? t("throwInput.tryAgain")
      : t("remoteCamera.startCamera");

  return (
    <main className="daily-entry">
      <section className="daily-intro" aria-labelledby="daily-intro-heading">
        {expired ? (
          <Timer aria-hidden="true" />
        ) : cameraError ? (
          <VideoOff aria-hidden="true" />
        ) : (
          <BoardMark framed />
        )}
        <h1 id="daily-intro-heading">
          {expired
            ? t("throwInput.timeUp")
            : cameraError
              ? t("throwInput.cameraError")
              : t("daily.cameraTitle")}
        </h1>
        <p role={problem ? "alert" : undefined}>
          {expired
            ? t("throwInput.didNotComplete")
            : cameraError
              ? errors[cameraError]
              : t("daily.cameraNote")}
        </p>
        {!problem && <p>{t("daily.cameraTimer")}</p>}
        <div>
          <button
            type="button"
            className="pill"
            onClick={start}
            disabled={requesting}
            aria-live="polite"
          >
            {requesting ? (
              <LoaderCircle
                aria-hidden="true"
                className="daily-spin"
                size={19}
              />
            ) : (
              !problem && <Video aria-hidden="true" size={19} />
            )}
            {label}
          </button>
          {cancel && (
            <button type="button" onClick={cancel}>
              {t("common.cancel")}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

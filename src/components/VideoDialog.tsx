import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { LoaderCircle, RotateCw, VideoOff } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import PlayerNameWithCountry from "@/components/PlayerNameWithCountry";
import { supabase } from "@/integrations/supabase/client";
import "@/features/daily/video.css";

interface VideoDialogProps {
  videoUrl: string | null;
  playerName: string;
  playerCountryCode?: string | null;
  throwDate: string;
  isOpen: boolean;
  onClose: () => void;
}

type VideoState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; src: string };

function Recording({ path, playerName }: { path: string; playerName: string }) {
  const { t } = useTranslation();
  const [state, setState] = useState<VideoState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data, error } = await supabase.storage
          .from("throw-videos")
          .createSignedUrl(path, 3600);
        if (!active) return;
        if (error || !data?.signedUrl) setState({ status: "error" });
        else setState({ status: "ready", src: data.signedUrl });
      } catch {
        if (active) setState({ status: "error" });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [path, attempt]);

  if (state.status === "loading") {
    return (
      <div role="status">
        <LoaderCircle aria-hidden="true" size={30} />
        <span className="sr-only">{t("common.loading")}</span>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="daily-playback-message" role="alert">
        <VideoOff size={32} aria-hidden="true" />
        <strong>{t("videoDialog.videoNotAvailable")}</strong>
        <p>{t("videoDialog.couldNotLoadVideo")}</p>
        <button
          type="button"
          className="ghost-pill"
          onClick={() => {
            setState({ status: "loading" });
            setAttempt((previous) => previous + 1);
          }}
        >
          <RotateCw aria-hidden="true" size={17} />
          {t("throwInput.tryAgain")}
        </button>
      </div>
    );
  }

  return (
    <video
      src={state.src}
      controls
      autoPlay
      playsInline
      aria-label={playerName}
      onError={() => setState({ status: "error" })}
    />
  );
}

export function VideoDialog({
  videoUrl,
  playerName,
  playerCountryCode,
  throwDate,
  isOpen,
  onClose,
}: VideoDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="daily-playback" aria-label={playerName}>
        <header>
          <div className="min-w-0">
            <DialogTitle>
              <PlayerNameWithCountry
                displayName={playerName}
                countryCode={playerCountryCode}
                className="max-w-full"
                textClassName="truncate py-0.5"
              />
            </DialogTitle>
            <DialogDescription>{throwDate}</DialogDescription>
          </div>
          <DialogClose type="button" className="daily-playback-close">
            {t("common.close")}
          </DialogClose>
        </header>
        <div className="daily-playback-media">
          {isOpen &&
            (videoUrl ? (
              <Recording
                key={videoUrl}
                path={videoUrl}
                playerName={playerName}
              />
            ) : (
              <div className="daily-playback-message">
                <VideoOff size={32} aria-hidden="true" />
                <p>{t("videoDialog.noVideoRecorded")}</p>
              </div>
            ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

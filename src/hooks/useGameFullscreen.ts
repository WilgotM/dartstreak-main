import { useEffect, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

export default function useGameFullscreen(host: RefObject<HTMLElement | null>) {
  const { t } = useTranslation();
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const update = () =>
      setFullscreen(
        !!document.fullscreenElement &&
          document.fullscreenElement === host.current,
      );
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, [host]);

  const exitFullscreen = async () => {
    if (
      document.fullscreenElement &&
      document.fullscreenElement === host.current
    ) {
      await document.exitFullscreen().catch(() => undefined);
    }
  };
  const toggleFullscreen = async () => {
    try {
      if (fullscreen) await document.exitFullscreen();
      else if (host.current?.requestFullscreen)
        await host.current.requestFullscreen();
      else toast.info(t("dartControls.fullscreenUnavailable"));
    } catch {
      toast.info(t("dartControls.fullscreenUnavailable"));
    }
  };
  return { fullscreen, toggleFullscreen, exitFullscreen };
}

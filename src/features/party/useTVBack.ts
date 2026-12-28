import { useEffect } from "react";
import { isTV } from "@/tv";

// Android sends a cancelable Escape before deciding whether to leave the
// WebView route. A nested dialog, editor or camera gets the first Back.
export function useTVBack(action: (() => void) | null) {
  useEffect(() => {
    if (!isTV || !action) return;
    function back(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing)
        return;
      if (
        document.querySelector(
          "dialog[open],[role=dialog]:not([data-state=closed]),[role=alertdialog],[role=listbox],[role=menu],.privacy-choice",
        )
      )
        return;
      event.preventDefault();
      if (event.repeat) return;
      const camera = document.querySelector<HTMLButtonElement>(
        ".mg3-camera[aria-pressed=true]:enabled",
      );
      if (camera) camera.click();
      else action();
    }
    window.addEventListener("keydown", back, true);
    return () => window.removeEventListener("keydown", back, true);
  }, [action]);
}

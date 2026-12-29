import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { isTV } from "@/tv";
import "./matchMenu.css";

interface Props {
  children: ReactNode;
  onExit: () => void;
  disabled?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function MatchMenu({ children, onExit, disabled, onOpenChange }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const label = t("party.matchMenu");

  const change = useCallback(
    (next: boolean) => {
      if (!next) dialog.current?.close?.();
      setOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    if (panel.showModal) panel.showModal();
    else panel.open = true;
    panel.querySelector("button")?.focus({ preventScroll: true });
    return () => panel.close?.();
  }, [open]);

  useEffect(() => {
    if (disabled && !open) return;
    function back(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing)
        return;
      if (
        !open &&
        document.querySelector(
          "dialog[open],[role=dialog]:not([data-state=closed]),[role=alertdialog],[role=listbox],[role=menu],.privacy-choice,.mg-dimmer > [role=alert]",
        )
      )
        return;
      event.preventDefault();
      if (event.repeat) return;
      // Capture already consumed Escape. Route it to the active camera
      // before opening the menu, just as the TV Back handler does.
      const camera = !open && document.querySelector<HTMLButtonElement>(
        ".mg3-camera[aria-pressed=true]:enabled",
      );
      if (camera) camera.click();
      else change(!open);
    }
    window.addEventListener("keydown", back, true);
    return () => window.removeEventListener("keydown", back, true);
  }, [disabled, open, change]);

  return (
    <>
      <button
        type="button"
        className="match-menu-trigger"
        aria-haspopup="dialog"
        aria-label={label}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => change(true)}
      >
        <kbd aria-hidden>{t(isTV ? "party.remoteBack" : "party.escape")}</kbd>
        {label}
      </button>
      {open &&
        createPortal(
          <dialog
            className="match-menu"
            ref={dialog}
            aria-label={label}
            onCancel={(event) => {
              event.preventDefault();
              change(false);
            }}
            onClose={() => {
              if (dialog.current && !dialog.current.open) change(false);
            }}
            onClick={(event) => {
              if (
                event.target === event.currentTarget ||
                (event.target instanceof Element &&
                  event.target.closest("button:enabled"))
              )
                change(false);
            }}
            onPointerMove={(event) => {
              if (
                event.pointerType !== "mouse" ||
                !(event.target instanceof Element)
              )
                return;
              event.target
                .closest<HTMLButtonElement>("button:enabled")
                ?.focus({ preventScroll: true });
            }}
            onKeyDown={(event) => {
              const delta =
                event.key === "ArrowDown"
                  ? 1
                  : event.key === "ArrowUp"
                    ? -1
                    : 0;
              if (!delta) return;
              event.preventDefault();
              const items = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"),
              );
              const index = items.findIndex(
                (item) => item === document.activeElement,
              );
              items[(index + delta + items.length) % items.length]?.focus();
            }}
          >
            <div className="match-menu-list">
              <h2>{label}</h2>
              <button type="button" data-tv-autofocus>
                {t("party.resume")}
              </button>
              {children}
              <button type="button" onClick={onExit}>
                {t("trainingLastOrders.endGame")}
              </button>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}

export function MatchTools({
  help,
  onHelp,
  fullscreen,
  onFullscreen,
}: {
  help: string;
  onHelp: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <button type="button" onClick={onHelp}>
        {help}
      </button>
      {!isTV && document.fullscreenEnabled && (
        <button type="button" onClick={onFullscreen}>
          {t(
            fullscreen
              ? "trainingTicTacToe.actions.exitFullscreen"
              : "trainingTicTacToe.actions.enterFullscreen",
          )}
        </button>
      )}
    </>
  );
}

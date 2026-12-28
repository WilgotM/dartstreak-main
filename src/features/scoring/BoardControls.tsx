import { QRCodeSVG } from "qrcode.react";
import { isTV } from "@/tv";
import { useLayoutEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, X } from "lucide-react";
import {
  boardAvailable,
  selectBoard,
  startPractice,
  useBoardState,
  validAddress,
} from "./useBoard";
import "./board.css";

export function BoardControls({
  guest = false,
  onClose,
}: {
  guest?: boolean;
  onClose?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const { host, mode, status, darts, practice, practiceError } = useBoardState();
  const [address, setAddress] = useState(host);
  const [open, setOpen] = useState(!!onClose);
  useLayoutEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  const toggle = useRef<HTMLButtonElement>(null);
  const previous = useRef(practice);
  useLayoutEffect(() => {
    if (open && previous.current !== practice) toggle.current?.focus();
    previous.current = practice;
  }, [practice, open]);
  if (!boardAvailable) return null;
  const manual = mode === "manual";
  const message = {
    ready: t("scoring.ready"),
    offline: t("scoring.offline"),
    stopped: t("scoring.stopped"),
    connecting: t("scoring.connecting"),
    calibrating: t("scoring.calibrating"),
    takeout: t("scoring.takeout"),
    unknown: t("scoring.unknown"),
  }[status];
  return (
    <>
      {!onClose && <button
        type="button"
        className={guest ? "board-menu" : "account-row"}
        aria-haspopup="dialog"
        onClick={() => {
          setAddress(host);
          setOpen(true);
        }}
      >
        <span>{t("scoring.name")}</span>
        <span
          className="board-value"
          data-connected={!manual && status === "ready"}
        >
          {practice ? t("scoring.simulator") : manual ? t("scoring.off") : message}
          <ChevronRight aria-hidden size={18} />
        </span>
      </button>}
      {open && (
        <dialog
          className="board-dialog"
          ref={dialog}
          aria-labelledby={id}
          onClose={() => {
            setOpen(false);
            onClose?.();
          }}
        >
          <div className="board-panel">
            <header>
              <h2 id={id}>{t("scoring.title")}</h2>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={() => dialog.current?.close()}
              >
                <X size={20} />
              </button>
            </header>
            <div className="board-readout" role="status">
              <span>{manual ? t("scoring.manual") : message}</span>
              {!manual && (
                <strong>{darts.map((d) => d.label).join("  ") || "–"}</strong>
              )}
            </div>
            {practice ? (
              <div className="practice-pair">
                <QRCodeSVG value={practice} size={236} marginSize={4} />
                <div>
                  <h3>{t("scoring.simulator")}</h3>
                  <p>{t("scoring.scan")}</p>
                  <strong>{practice}</strong>
                </div>
              </div>
            ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (validAddress(address.trim()))
                  selectBoard("board", address.trim());
              }}
            >
              <label>
                {t("scoring.address")}
                <input
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                />
              </label>
              <p>
                {!validAddress(address.trim())
                  ? t("scoring.invalid")
                  : !manual && status === "offline"
                    ? t("scoring.help")
                    : !manual && status === "stopped"
                      ? t("scoring.stoppedHelp")
                      : t("scoring.hint")}
              </p>
              <button
                type="submit"
                className="pill"
                disabled={!validAddress(address.trim())}
              >
                {manual ? t("scoring.connect") : t("scoring.reconnect")}
              </button>
            </form>
            )}
            {practiceError && <p role="alert">{t("scoring.networkError")}</p>}
            {isTV && window.PracticeBoard && (
              <button
                type="button"
                ref={toggle}
                className="ghost-pill"
                disabled={practice === ""}
                onClick={() => practice ? selectBoard("board") : startPractice(i18n.language)}
              >
                {practice ? t("scoring.stopSimulator") : t("scoring.addManual")}
              </button>
            )}
            {!isTV && !manual && (
              <button
                type="button"
                className="ghost-pill"
                onClick={() => {
                  selectBoard("manual");
                  dialog.current?.close();
                }}
              >
                {t("scoring.forget")}
              </button>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}

import { isTV } from "@/tv";
import { BoardControls } from "./BoardControls";
import { useTranslation } from "react-i18next";
import { setManualOverride, useBoardState } from "./useBoard";
import "./board.css";

export function BoardFallback({
  preflight = false,
  daily = false,
  required = false,
}: {
  preflight?: boolean;
  daily?: boolean;
  required?: boolean;
}) {
  const { t } = useTranslation();
  const { mode, manual, status, darts } = useBoardState();
  if (mode !== "board" || manual) return null;
  const occupied = preflight && darts.length > 0;
  if (
    !daily &&
    !occupied &&
    (status === "ready" || (!preflight && status === "takeout"))
  )
    return null;
  const label = {
    ready: occupied ? t("scoring.takeout") : t("scoring.ready"),
    offline: t("scoring.offline"),
    stopped: t("scoring.stopped"),
    unknown: t("scoring.unknown"),
    connecting: t("scoring.connecting"),
    takeout: t("scoring.takeout"),
    calibrating: t("scoring.calibrating"),
  }[status];
  if (isTV) return <BoardControls guest />;
  return (
    <div className="board-fallback">
      <span role="status">{label}</span>
      {!required && <button
        className="text-action"
        type="button"
        onClick={() => setManualOverride(true)}
      >
        {daily ? t("scoring.disconnect") : t("scoring.manualGame")}
      </button>}
    </div>
  );
}

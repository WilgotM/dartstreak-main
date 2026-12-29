import { isTV } from "@/tv";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Undo2 } from "lucide-react";
import PartyPanel, { type PanelProps } from "../PartyPanel";
import PartyRoster, { type LobbyProps } from "../PartyRoster";
import { colours, miss, type Dart } from "./fleet";
import { active, beforeDart, editableVisit, type Battle } from "./game";
import { Radar } from "./Radar";
import { Legend } from "./Ships";

export function Panel(props: PanelProps) {
  return (
    <PartyPanel
      {...props}
      prefix="fh"
      fallbackFocus=".fh-restart, .fh-deploy, .fh-trigger, .fh-controls button:enabled, .match-menu-trigger:enabled"
    />
  );
}

export function Lobby({ onClose, ...roster }: LobbyProps) {
  const { t } = useTranslation();
  return (
    <Panel className="fh-lobby" title={t("trainingLastOrders.roster")} onClose={onClose}>
      <PartyRoster prefix="fh" colours={colours} {...roster} />
    </Panel>
  );
}

export function Rules({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel
      className="fh-rules"
      title={t("trainingLastOrders.rules.title")}
      onClose={onClose}
    >
      {["hunt", "turn", "win", "manual", "correction"].map((rule) => (
        <section key={rule}>
          <h3>{t(`trainingFleetHunter.rules.${rule}.title`)}</h3>
          <p>{t(`trainingFleetHunter.rules.${rule}.body`)}</p>
          {rule === "hunt" && <Legend />}
        </section>
      ))}
      <button type="button" className="pill" onClick={onClose}>
        {t("common.close")}
      </button>
    </Panel>
  );
}

interface EditorProps {
  game: Battle;
  missing: boolean;
  selected?: number;
  onClose: () => void;
  onEntry: (index: number, dart: Dart) => void;
  onUndo?: () => void;
}

export function Editor({ game, missing, selected, onClose, onEntry, onUndo }: EditorProps) {
  const { t } = useTranslation();
  const visit = missing ? game : editableVisit(game);
  const [index, setIndex] = useState(
    missing ? game.darts.length : (selected ?? (visit?.darts.length ?? 0) - 1),
  );
  const original = visit?.darts[index];
  return (
    <Panel
      className="fh-editor"
      title={t(missing ? "trainingLastOrders.missing" : "trainingLastOrders.correctDart")}
      onClose={onClose}
    >
      {!visit && <p>{t("trainingFleetHunter.botUndo")}</p>}
      {visit && (
        <>
          <div className="fh-edit-details">
            <p>
              {visit === game
                ? t("trainingLastOrders.active", {
                    player: active(visit).name,
                    index: index + 1,
                  })
                : t("trainingLastOrders.previousTurn", { player: active(visit).name })}
            </p>
            {!missing && (
              <div className="fh-edits">
                {visit.darts.map((d, i) => (
                  <button
                    type="button"
                    key={i}
                    aria-pressed={i === index}
                    aria-label={
                      t("trainingLastOrders.correct", { index: i + 1 }) +
                      " · " +
                      (d.point ? d.label : t("trainingMiniGolf.miss"))
                    }
                    onClick={() => setIndex(i)}
                  >
                    {i + 1} · {d.point ? d.label : t("trainingMiniGolf.miss")}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Radar
            key={index}
            game={missing ? game : beforeDart(visit, index)}
            initial={original?.point ?? undefined}
            editing
            onFire={(dart) => onEntry(index, dart)}
          />
          <div className="fh-edit-help">
            <p>
              {t(
                isTV
                  ? "trainingMiniGolf.remotePoint"
                  : missing
                    ? "trainingLastOrders.unreadHint"
                    : "trainingFleetHunter.correctHint",
              )}
            </p>
            {original?.approximate && <p>{t("trainingFleetHunter.estimate")}</p>}
          </div>
        </>
      )}
      <div className="fh-edit-actions">
        {visit && (
          <button type="button" className="pill" onClick={() => onEntry(index, miss)}>
            {t("trainingMiniGolf.miss")}
          </button>
        )}
        {!missing && (
          <button type="button" className="ghost-pill" disabled={!onUndo} onClick={onUndo}>
            <Undo2 aria-hidden size={18} />
            {t("dartControls.undo")}
          </button>
        )}
      </div>
    </Panel>
  );
}

import { isTV } from "@/tv";
import { useTranslation } from "react-i18next";
import { Maximize, Minus, Plus } from "lucide-react";
import DartbotSetup from "@/components/training/DartbotSetup";
import { useBoardState } from "@/features/scoring/useBoard";
import PlayerNameField from "./PlayerNameField";
import "./roster.css";
import type { PartyPlayers } from "./usePartyPlayers";

export interface LobbyProps {
  setup: PartyPlayers;
  onClose: () => void;
  onStart: (manual?: boolean) => void;
  onFullscreen?: () => void;
}

type RosterProps = Omit<LobbyProps, "onClose"> & {
  prefix: string;
  colours: string[];
};

// The solo games share the same local roster, bot and board controls.
export default function PartyRoster({
  setup,
  prefix,
  colours,
  onStart,
  onFullscreen,
}: RosterProps) {
  const { t } = useTranslation();
  const board = useBoardState();
  return (
    <>
      <DartbotSetup {...setup.dartbot} />
      <div className="roster-count">
        {t(setup.game + ".setup.count")}
        {setup.canAdd && (
          <button type="button" onClick={setup.addPlayer}>
            <Plus aria-hidden size={18} />
            {t("trainingRedZone.setup.addPlayer")}
          </button>
        )}
      </div>
      <form
        id={prefix + "-roster"}
        className="roster-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!setup.error) onStart();
        }}
      >
        {setup.players.map((player, i) => {
          const label = t("trainingRedZone.setup.playerDefault", { index: i + 1 });
          return (
            <div key={player.id} className="roster-person">
              <i style={{ backgroundColor: colours[i] }} aria-hidden />
              <PlayerNameField setup={setup} player={player} label={label} />
              {setup.canRemove && (
                <button
                  type="button"
                  className={prefix + "-icon"}
                  aria-label={
                    t("trainingRedZone.setup.removePlayer") + " " + (player.name || label)
                  }
                  onClick={() => setup.removePlayer(player.id)}
                >
                  <Minus aria-hidden size={18} />
                </button>
              )}
            </div>
          );
        })}
        {setup.error && <p role="alert">{setup.error}</p>}
      </form>
      <div className="roster-launch">
        <button
          type="submit"
          className="pill"
          form={prefix + "-roster"}
          disabled={!!setup.error}
        >
          {t(setup.game + ".setup.launch")}
        </button>
        {onFullscreen && (
          <button
            type="button"
            className="ghost-pill"
            disabled={!!setup.error}
            aria-label={t("trainingLastOrders.setup.fullscreen")}
            title={t("trainingLastOrders.setup.fullscreen")}
            onClick={() => {
              onFullscreen();
              onStart();
            }}
          >
            <Maximize aria-hidden size={21} />
          </button>
        )}
      </div>
      {isTV ? null : board.mode === "board" ? (
        <button
          type="button"
          className="roster-without"
          disabled={!!setup.error}
          onClick={() => onStart(true)}
        >
          {t("trainingLastOrders.setup.demo")}
        </button>
      ) : (
        <p>{t(setup.game + ".setup.manual")}</p>
      )}
    </>
  );
}

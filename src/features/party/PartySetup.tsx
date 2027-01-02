import { isTV } from "@/tv";
import { TVChoice } from "@/components/TVChoice";
import { useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronDown, Minus, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import DartbotSetup from "@/components/training/DartbotSetup";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import PlayerNameField from "./PlayerNameField";
import { palette, type PartyPlayers } from "@/features/party/usePartyPlayers";

const colorKey = (name: string) => `party.${name}`;

function ColorPicker({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  if (isTV)
    return (
      <TVChoice
        title={label}
        value={value}
        onChange={onChange}
        options={Object.entries(palette).map(([name, color]) => ({
          value: color,
          label: t(colorKey(name)),
          color,
        }))}
      />
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        className="party-color-toggle"
        aria-label={label}
        title={label}
      >
        <span style={{ backgroundColor: value }} />
        <ChevronDown size={14} aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        className="party-palette"
        align="start"
        collisionPadding={12}
        aria-label={label}
      >
        {Object.entries(palette).map(([name, color]) => (
          <button
            key={name}
            type="button"
            aria-pressed={value === color}
            aria-label={t(colorKey(name))}
            title={t(colorKey(name))}
            onClick={() => {
              onChange(color);
              setOpen(false);
            }}
          >
            <span style={{ backgroundColor: color }}>
              {value === color && <Check size={18} aria-hidden />}
            </span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

interface PartySetupProps {
  setup: PartyPlayers;
  illustration: ReactNode;
  children: ReactNode;
  onStart: () => void;
}

export default function PartySetup({
  setup,
  illustration,
  children,
  onStart,
}: PartySetupProps) {
  const { t } = useTranslation();
  const {
    game,
    dartbot,
    players,
    error,
    canAdd,
    canRemove,
    addPlayer,
    updatePlayer,
    removePlayer,
  } = setup;
  const teams = game === "trainingTicTacToe";

  return (
    <div className="party-setup">
      <section className="party-intro">
        <h1 className="page-title">{t(game + ".title")}</h1>
        <p>
          {game === "trainingGolf"
            ? t("trainingGolf.summary")
            : teams
              ? t("party.gridSummary")
              : t("party.zoneSummary")}
        </p>
        <div className="party-illustration" aria-hidden>
          {illustration}
        </div>
      </section>
      <form
        className="party-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!error) onStart();
        }}
      >
        {!setup.configured && <DartbotSetup {...dartbot} />}
        <section className="party-field">
          <div className="party-label">
            <h2>
              {teams ? t("trainingTicTacToe.setup.title") : t("match.players")}
            </h2>
            {canAdd && (
              <button type="button" className="text-action" onClick={addPlayer}>
                <Plus size={16} aria-hidden />
                {t("trainingRedZone.setup.addPlayer")}
              </button>
            )}
          </div>
          {players.map((player, index) => {
            if (player.botLevelId && !teams) return null;
            const label = teams
              ? t(
                  player.id === "A"
                    ? "trainingTicTacToe.setup.teamA"
                    : "trainingTicTacToe.setup.teamB",
                )
              : t("trainingRedZone.setup.playerDefault", { index: index + 1 });
            return (
              <div key={player.id} className="party-name">
                <ColorPicker
                  value={player.color}
                  label={t("party.color", {
                    player: player.name.trim() || label,
                  })}
                  onChange={(color) => updatePlayer(player.id, { color })}
                />
                <PlayerNameField setup={setup} player={player} label={label} />
                {canRemove && (
                  <button
                    type="button"
                    className="circle-button"
                    onClick={() => removePlayer(player.id)}
                    aria-label={`${t("trainingRedZone.setup.removePlayer")} ${player.name || label}`}
                  >
                    <Minus size={18} aria-hidden />
                  </button>
                )}
              </div>
            );
          })}
          {error && (
            <p className="party-error" role="alert">
              {error}
            </p>
          )}
        </section>
        {children}
        <button
          type="submit"
          className="pill party-start"
          disabled={Boolean(error)}
        >
          {t(game + ".setup.start")} <ArrowRight size={19} aria-hidden />
        </button>
      </form>
    </div>
  );
}

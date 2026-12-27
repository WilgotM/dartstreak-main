import { MAX_PARTY_NAME_LENGTH } from "./partyNames";
import type { PartyPlayer, PartyPlayers } from "./usePartyPlayers";
import "./playerName.css";

export default function PlayerNameField({
  setup,
  player,
  label,
}: {
  setup: PartyPlayers;
  player: PartyPlayer;
  label: string;
}) {
  if (setup.configured)
    return <bdi className="party-player-name">{player.name}</bdi>;
  return (
    <input
      aria-label={label}
      placeholder={label}
      autoComplete="off"
      maxLength={MAX_PARTY_NAME_LENGTH}
      value={player.name}
      disabled={!!player.botLevelId}
      onFocus={(event) => {
        if (player.name === label) event.currentTarget.select();
      }}
      onChange={(event) =>
        setup.updatePlayer(player.id, { name: event.target.value })
      }
    />
  );
}

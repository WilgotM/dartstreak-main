import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { DEFAULT_DARTBOT_LEVEL } from "@/lib/trainingDartbot";
import usePartyNames from "./usePartyNames";
import { duplicateNames, partyCapacity, partyLimit } from "./partyNames";

const slugs = {
  trainingGolf: "golf",
  trainingRedZone: "red-zone",
  trainingTicTacToe: "tic-tac-toe",
  trainingFourInARow: "4-in-a-row",
  trainingFleetHunter: "fleet-hunter",
  trainingBoardIsLava: "the-board-is-lava",
  trainingLastOrders: "last-orders",
  trainingBowling: "bowling",
  trainingStackAttack: "stack-attack",
  trainingCurling: "curling",
  trainingMiniGolf3d: "mini-golf-3d",
  trainingMiniGolf: "mini-golf",
};

export type PartyGame = keyof typeof slugs;

export interface PartyPlayer {
  id: string;
  name: string;
  color: string;
  botLevelId?: number;
}

export const palette = {
  mint: "#a6dace",
  ivory: "#ede7de",
  blue: "#3b82f6",
  rose: "#f43f5e",
  emerald: "#10b981",
  amber: "#f59e0b",
  purple: "#a855f7",
  cyan: "#06b6d4",
  red: "#ef4444",
  green: "#22c55e",
};

const colors = Object.values(palette);

type PlayerDraft = Omit<PartyPlayer, "name"> & {
  name?: string;
  number: number;
};

export default function usePartyPlayers(game: PartyGame) {
  const { t } = useTranslation();
  const teams = game === "trainingTicTacToe";
  const { minimum, maximum } = partyCapacity(slugs[game]);
  const { names: active, group, save } = usePartyNames();
  const configured = active.length > 0;
  const [roster, setRoster] = useState<PlayerDraft[]>(() =>
    Array.from(
      {
        length: configured
          ? Math.max(active.length, group.botLevelId ? 2 : 1)
          : minimum,
      },
      (_, index) => ({
        id: index === 0 ? "A" : index === 1 ? "B" : String(index + 1),
        number: index + 1,
        color: colors[index],
        name: active[index],
      }),
    ),
  );
  const nextNumber = useRef(roster.length + 1);
  const [bot, setBot] = useState(!!group.botLevelId);
  const [challenger, setChallenger] = useState<string>();
  const [levelId, setLevelId] = useState(
    group.botLevelId ?? DEFAULT_DARTBOT_LEVEL,
  );

  // Only derive names for untouched fields, so locale and opponent switches
  // never overwrite someone's own name or an intentionally empty input.
  const players: PartyPlayer[] = roster.map(({ id, number, name, color }) => ({
    id,
    color,
    name:
      name ??
      (teams
        ? t(
            id === "A"
              ? "trainingTicTacToe.players.playerA"
              : "trainingTicTacToe.players.playerB",
          )
        : t("trainingRedZone.setup.playerDefault", { index: number })),
  }));

  if (bot) {
    players[0].name = challenger ?? players[0].name;
    players.splice(1, players.length - 1, {
      id: teams ? "B" : "dartbot",
      name: t("trainingDartbot.name"),
      botLevelId: levelId,
      color: teams
        ? (roster[1]?.color ?? colors[1])
        : colors.find((color) => color !== roster[0].color),
    });
  }

  const updatePlayer = (
    id: string,
    patch: Partial<Pick<PartyPlayer, "name" | "color">>,
  ) => {
    if (bot && patch.name !== undefined) {
      setChallenger(patch.name);
      return;
    }
    setRoster((current) =>
      current.map((player) =>
        player.id === id ? { ...player, ...patch } : player,
      ),
    );
  };

  const addPlayer = () => {
    if (configured || bot || roster.length >= maximum) return;
    const number = nextNumber.current++;
    const color = colors.find(
      (option) => !roster.some((player) => player.color === option),
    );
    setRoster([...roster, { id: String(number), number, color }]);
  };

  const removePlayer = (id: string) => {
    if (!configured && !bot && roster.length > minimum)
      setRoster(roster.filter((player) => player.id !== id));
  };

  const names = players.map((player) => player.name.trim());
  let error: string | null = null;
  const limit = partyLimit(slugs[game], names.length, bot);
  if (limit) error = t(limit, { count: names.length });
  else if (names.includes("")) error = t(game + ".setup.namesRequired");
  else if (!teams && duplicateNames(names))
    error = t("trainingRedZone.setup.duplicateNames");
  else if (teams && players[0].color === players[1].color)
    error = t("trainingTicTacToe.setup.colorsMustDiffer");

  return {
    game,
    players,
    configured,
    remember() {
      if (!configured && !error) {
        save({
          names: bot ? [names[0]] : names,
          botLevelId: bot ? levelId : undefined,
        });
      }
    },
    updatePlayer,
    addPlayer,
    removePlayer,
    error,
    canAdd: !configured && !bot && roster.length < maximum,
    canRemove: !configured && !bot && roster.length > minimum,
    dartbot: {
      enabled: bot,
      levelId,
      onEnabledChange: setBot,
      onLevelChange: setLevelId,
    },
  };
}

export type PartyPlayers = ReturnType<typeof usePartyPlayers>;

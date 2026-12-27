import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  findCheckoutRoutes,
  formatRoute,
  pickEasiestRoute,
  pickFastestRoute,
} from "@/lib/trainingCheckout";
import type { BoardCell, Player, RoundResult } from "@/features/party/grid";
import type { PartyPlayer } from "@/features/party/usePartyPlayers";

type Props = {
  board: BoardCell[];
  players: Record<Player, PartyPlayer>;
  pending: number[];
  winner: RoundResult | null;
  disabled: boolean;
  total: number;
  darts: number;
  double: boolean;
};

export default function TicTacToeBoard({
  board,
  players,
  pending,
  winner,
  disabled,
  total,
  darts,
  double,
}: Props) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<BoardCell>();
  const target =
    picked &&
    board.includes(picked) &&
    !disabled &&
    !pending.includes(picked.id)
      ? picked.target
      : null;
  const finishes = useMemo(() => {
    const hints = new Map<number, { easiest: string | null; fastest: string | null }>();
    if (disabled) return hints;
    for (const cell of board) {
      if (cell.owner || pending.includes(cell.id)) continue;
      const possibilities = findCheckoutRoutes({
        currentTotal: total,
        target: cell.target,
        dartsLeft: darts,
        finishOnDouble: double,
      });
      hints.set(cell.target, {
        easiest: formatRoute(pickEasiestRoute(possibilities)),
        fastest: formatRoute(pickFastestRoute(possibilities)),
      });
    }
    return hints;
  }, [board, pending, disabled, total, darts, double]);
  const routes = target === null ? null : finishes.get(target);

  return (
    <>
      <div className="grid-squares">
        {board.map((cell) => {
          const owner = players[cell.owner!];
          const ready = pending.includes(cell.id);
          const finish = finishes.get(cell.target);
          return (
            <button
              key={cell.id}
              data-pending={ready}
              data-won={winner?.winningLine.includes(cell.id)}
              data-selected={cell.target === target}
              style={
                owner && { color: owner.color, background: owner.color + "18" }
              }
              disabled={!!owner || disabled || ready}
              aria-label={
                owner
                  ? owner.name + " " + cell.target
                  : (ready
                      ? t("trainingTicTacToe.turn.pendingSquare")
                      : t("trainingTicTacToe.board.target")) +
                    " " +
                    cell.target +
                    (finish ? ", " + (finish.fastest ?? t("trainingTicTacToe.board.noFinish")) : "")
              }
              onClick={() => {
                if (!ready) setPicked(picked === cell ? undefined : cell);
              }}
            >
              {owner ? (
                <span>{cell.owner === "A" ? "×" : "○"}</span>
              ) : (
                <>
                  {cell.target}
                  {finish && (
                    <small>{finish.fastest?.split(" + ").join(" · ") ?? "—"}</small>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>
      <div className="grid-hint" aria-live="polite">
        {routes ? (
          routes.easiest ? (
            <>
              <span>
                {t("trainingTicTacToe.board.easiest")} <b>{routes.easiest}</b>
              </span>
              {routes.fastest !== routes.easiest && (
                <span>
                  {t("trainingTicTacToe.board.fastest")} <b>{routes.fastest}</b>
                </span>
              )}
            </>
          ) : (
            t("trainingTicTacToe.board.noFinish")
          )
        ) : (
          !winner && t("party.guideHint")
        )}
      </div>
    </>
  );
}

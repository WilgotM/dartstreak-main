import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Artwork } from "./Artwork";
import { columns, landing, routes, targets, type Game } from "./game";

interface BoardProps {
  game: Game;
  names: string[];
  demo: boolean;
  onMark?: (column: number) => void;
}

export default function Board({ game, names, onMark, demo }: BoardProps) {
  const { t } = useTranslation();
  const [hover, setHover] = useState<number | null>(null);
  const plans = useMemo(() => routes(game), [game]);
  const preview =
    onMark && hover !== null && plans.has(targets[hover]) ? landing(game.board, hover) : null;

  return (
    <div className="four-rack">
      <div className="four-targets" role="group" aria-label={t("trainingFourInARow.columns")}>
        {targets.map((target, column) => {
          const full = game.board[column] !== null;
          const plan = plans.get(target);
          const hit = game.drop !== null && game.drop % columns === column;
          const cells = game.board
            .filter((_, i) => i % columns === column)
            .reverse()
            .flatMap((side) => (side === null ? [] : [names[side]]));
          const action = full ? "full" : onMark ? (demo ? "aim" : "mark") : "target";
          const guide = plan?.darts.map((d) => d.label).join("·");
          const label = [
            t("trainingFourInARow." + action, {
              column: column + 1,
              target: guide ? target + " " + guide : target,
            }),
            cells.length ? t("trainingFourInARow.stack", { players: cells.join(", ") }) : null,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <button
              type="button"
              className="four-column"
              key={target}
              disabled={!onMark || !plan}
              aria-label={label}
              data-hit={hit && !game.result}
              data-full={full && !hit}
              data-past={!plan && !hit && !game.result && !full}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") setHover(column);
              }}
              onPointerLeave={() => setHover(null)}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) setHover(column);
              }}
              onBlur={() => setHover(null)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                const buttons =
                  event.currentTarget.parentElement.querySelectorAll<HTMLButtonElement>(
                    "button:enabled",
                  );
                const from = Array.from(buttons).indexOf(event.currentTarget);
                const step = event.key === "ArrowLeft" ? -1 : 1;
                buttons[(from + step + buttons.length) % buttons.length]?.focus();
              }}
              onClick={() => {
                setHover(null);
                onMark?.(column);
              }}
            >
              <span className="four-number">
                <strong>{target}</strong> {guide && <small>{guide}</small>}
              </span>
            </button>
          );
        })}
      </div>
      <Artwork board={game.board} line={game.result} preview={preview} />
    </div>
  );
}

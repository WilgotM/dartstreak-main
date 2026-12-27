import { useLayoutEffect, useRef } from "react";
import { glassSize, type LastOrdersGame } from "./game";

// Use the rendered glass positions. A pass can cross the entire bar, or
// travel between the two shelves on portrait screens.
export default function useTableMotion(game: LastOrdersGame, reveal: boolean) {
  const rack = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    const table = rack.current;
    const last = game.darts.at(-1);
    if (
      !reveal ||
      !last ||
      !table?.animate ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const passing =
      game.event?.name === "hotPotato" && last.event === "hotPotato" && !last.burst;
    if (!passing && !last.stolen) return;

    const glasses = table.querySelectorAll<HTMLElement>(".lo-mug");
    const animations: Animation[] = [];
    if (passing && game.event?.name === "hotPotato") {
      const { holder } = game.event;
      const from =
        glasses[(holder + glasses.length - 1) % glasses.length].getBoundingClientRect();
      const to = glasses[holder].getBoundingClientRect();
      const keg = glasses[holder].querySelector(".lo-keg");
      if (keg) {
        const x = from.x - to.x;
        const y = from.y - to.y;
        animations.push(
          keg.animate(
            [
              { transform: `translate(${x}px, ${y}px) rotate(-8deg)` },
              {
                transform: `translate(${x / 2}px, ${y / 2 - to.height * 0.32}px) rotate(14deg)`,
                offset: 0.5,
              },
              { transform: "translateY(4%) rotate(-5deg)", offset: 0.9 },
              { transform: "none" },
            ],
            { duration: 480, easing: "ease-in-out" },
          ),
        );
      }
    }

    if (last.stolenFrom !== undefined) {
      const victim = last.stolenFrom;
      const from = glasses[victim].getBoundingClientRect();
      const to = glasses[game.current].getBoundingClientRect();
      const seat = table.children[victim].getBoundingClientRect();
      const start =
        from.y +
        from.height * (0.73 - (0.59 * (game.players[victim].ml + last.stolen)) / glassSize) -
        seat.y;
      const end = to.y + to.height * 0.16 - seat.y;
      const distance = to.x - from.x;
      const lift = from.height * 0.52;
      table.querySelectorAll(".lo-drop").forEach((drop, i) => {
        // A short stagger keeps the head and tail of the stream distinct.
        const steps = Array.from({ length: 13 }, (_, j) => {
          const t = j / 12;
          const y = start + (end - start) * t - (lift + i * 2) * 4 * t * (1 - t);
          return {
            transform: `translate(${distance * t}px, ${y}px) scale(${1 - i * 0.06})`,
            opacity: j === 0 || j === 12 ? 0 : 1,
          };
        });
        animations.push(drop.animate(steps, { duration: 435, delay: i * 26 }));
      });
    }
    return () => animations.forEach((animation) => animation.cancel());
  }, [game, reveal]);

  return rack;
}

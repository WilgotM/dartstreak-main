import { describe, expect, it } from "vitest";
import { livesOptions, nextPlayer, recordVisit, startRedZone } from "./redZone";

const players = ["A", "B", "C"].map((id) => ({ id, name: id, color: "red" }));

describe("Red Zone Survival", () => {
  it("only offers positive starting lives", () => {
    expect(livesOptions).toEqual([1, 3, 5]);
  });

  it.each(livesOptions)("eliminates the player on loss %i", (lives) => {
    let game = startRedZone(players, "expanding", lives);
    for (let round = 1; round <= lives; round++) {
      expect(nextPlayer(game)?.id).toBe("A");
      game = recordVisit(game, 1);
      expect(game.players[0]).toMatchObject({
        lives: lives - round,
        outIn: round === lives ? round : null,
      });
      game = recordVisit(recordVisit(game, null), null);
    }
    expect(nextPlayer(game)?.id).toBe("B");
  });
});

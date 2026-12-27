import {
  DARTBOARD_NUMBERS,
  dartbotTurnForm,
  getDartbotLevel,
  simulateDartbotThrow,
  type DartbotAim,
} from "@/lib/trainingDartbot";
import {
  currentPlayer,
  danger,
  pointDart,
  scoreDart,
  target,
  type Game,
  type Point,
} from "./game";

// Sample the same circular normal distribution as training Dartbot. Keep
// the samples fixed so comparing two targets doesn't favour a lucky roll.
const pattern = Array.from({ length: 64 }, (_, i) => {
  const r = Math.sqrt(-2 * Math.log((i + 0.5) / 64));
  return { x: Math.cos(i * 2.4) * r, y: Math.sin(i * 2.4) * r };
});

export function chooseAim(game: Game, spreadMm: number): DartbotAim {
  const lava = danger(game);
  const penalty = currentPlayer(game).lives === 1 ? 80 : 45;
  let best = -Infinity;
  let choice: DartbotAim = { kind: "DB", value: 50 };
  function evaluate(aim: DartbotAim, point: Point) {
    let value = 0;
    for (const sample of pattern) {
      const dart = pointDart({
        x: point.x + (sample.x * spreadMm) / 170,
        y: point.y + (sample.y * spreadMm) / 170,
      });
      const hit = scoreDart(dart, lava, game.darts);
      value += hit.points || -penalty;
    }
    if (value > best) {
      best = value;
      choice = aim;
    }
  }
  evaluate(choice, { x: 0, y: 0 });
  for (const sector of DARTBOARD_NUMBERS) {
    if (lava.includes(sector)) continue;
    evaluate({ kind: "S", value: sector }, target(sector));
    evaluate({ kind: "T", value: sector }, target(sector, 3));
  }
  return choice;
}

export function botDart(game: Game, random = Math.random) {
  const level = getDartbotLevel(currentPlayer(game).botLevelId);
  const form = dartbotTurnForm(random);
  const aim = chooseAim(game, level.spreadMm * form);
  const { x, y } = simulateDartbotThrow(level, aim, random, form);
  return pointDart({ x: (x - 100) / 83, y: (y - 100) / 83 });
}

export function practiceDart(aim: Point) {
  const angle = Math.random() * Math.PI * 2;
  const r = (Math.sqrt(-2 * Math.log(1 - Math.random())) * 13) / 170;
  return pointDart({ x: aim.x + Math.cos(angle) * r, y: aim.y + Math.sin(angle) * r });
}

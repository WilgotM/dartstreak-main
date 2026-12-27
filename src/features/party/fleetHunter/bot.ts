import { getDartbotLevel } from "@/lib/trainingDartbot";
import { afloat, circle, shot, type Ship } from "./fleet";
import { active, type Battle } from "./game";

// Track enemy contacts, favour damaged ships and re-aim after each splash.
// The bot has a real spread in millimetres and can hit a friendly hull.
export function botDart(game: Battle, random = Math.random) {
  const level = getDartbotLevel(active(game).botLevelId);
  const live = game.ships.filter((s) => afloat(s) && s.owner !== game.current);
  const fireAt = ({ x, y }: Ship) => {
    const spread = level.spreadMm * (random() < 0.04 ? 1.7 : 1);
    const r = spread * Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, random())));
    const a = random() * circle;
    return shot({ x: x + r * Math.cos(a), y: y + r * Math.sin(a) });
  };
  const damaged = live.filter((s) => s.damage);
  const candidates = damaged.length && random() < 0.65 + level.id * 0.016 ? damaged : live;
  return fireAt(candidates[Math.floor(random() * candidates.length)]);
}

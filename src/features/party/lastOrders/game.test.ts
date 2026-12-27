import { describe, expect, it } from "vitest";
import { DART_OPTIONS } from "@/lib/trainingCheckout";
import {
  chooseLastOrdersAim,
  correctDart,
  events,
  winner,
  turnComplete,
  modes,
  nextTurn,
  startLastOrders,
  throwDart,
  type EventName,
  type LastOrdersGame,
} from "./game";

const players = Array.from({ length: 8 }, (_, i) => ({
  id: String(i),
  name: "Player " + (i + 1),
  color: "mint",
}));
const miss = { score: 0, label: "MISS", isDouble: false, segment: null };
const hit = (label: string) => {
  const dart = DART_OPTIONS.find((candidate) => candidate.label === label)!;
  return { ...dart, segment: dart.value > 20 ? 25 : dart.value };
};
const single = hit("S20");
const triple = hit("T20");
const bull = hit("BULL");

function game(
  volumes = [0, 0],
  event?: Exclude<EventName, "hotPotato" | "angryBartender" | "kegExplosion">,
) {
  const match = startLastOrders(players.slice(0, volumes.length), "classic", 0x80000000);
  volumes.forEach((ml, i) => (match.players[i].ml = ml));
  if (event) match.event = { name: event, remaining: 1 };
  return match;
}

describe("Last Orders", () => {
  it("allows 2–8 local players and clears their glasses and caps on a rematch", () => {
    expect(() => startLastOrders(players.slice(0, 1), "party")).toThrow(RangeError);
    expect(() => startLastOrders([...players, players[0]], "party")).toThrow(RangeError);
    const match = game([10, 20, 30, 40, 50, 60, 70, 80]);
    match.players[0].caps = 2;
    const fresh = startLastOrders(match.players, "party", 0x80000000);
    expect(fresh.players).toHaveLength(8);
    expect(fresh.players.every(({ caps, ml }) => !caps && !ml)).toBe(true);
    expect(fresh.previous).toBeNull();
  });

  it.each([
    [109, 169, 0],
    [110, 0, 1],
    [140, 0, 1],
    [141, 100, 0],
  ])("resolves %i ml plus T20 on the dart, including both boundaries", (start, ml, caps) => {
    const before = game([start, 0]);
    const after = throwDart(before, triple);
    expect(after.players[0]).toMatchObject({ ml, caps });
    expect(after.darts[0]).toMatchObject({ added: 60, total: start + 60 });
    expect(after.previous).toBe(before);
    expect(before.players[0].ml).toBe(start);
    expect(turnComplete(after)).toBe(start >= 110);
    if (start >= 110) expect(throwDart(after, single)).toBe(after);
  });

  it("steals one sip from only the fullest rival on an inner bull", () => {
    const match = game([100, 0, 6, 12, 45, 50, 23, 0]);
    expect(throwDart(match, hit("25")).players.map((p) => p.ml)).toEqual([
      125, 0, 6, 12, 45, 50, 23, 0,
    ]);
    const stolen = throwDart(match, bull);
    expect(stolen.darts[0]).toMatchObject({ total: 170, stolen: 20, stolenFrom: 5, added: 70 });
    expect(stolen.players.map((p) => p.ml)).toEqual([0, 0, 6, 12, 45, 30, 23, 0]);
    expect(stolen.players[0].caps).toBe(1);
    expect(stolen.previous.players[2].ml).toBe(6);
  });

  it("only identifies a victim if a sip actually changed hands", () => {
    const empty = throwDart(game([0, 0, 0]), bull);
    expect(empty.darts[0].stolenFrom).toBeUndefined();
    const tied = throwDart(game([0, 18, 18]), bull);
    expect(tied.darts[0]).toMatchObject({ stolenFrom: 1, stolen: 18, added: 68 });
    expect(tied.players.map((p) => p.ml)).toEqual([68, 0, 18]);
  });

  it("stops immediately on a third cap and can undo the winning dart", () => {
    const before = game([120, 0]);
    before.players[0].caps = 2;
    const won = throwDart(before, triple);
    expect(winner(won)).toBe(won.players[0]);
    expect(won.players[0]).toMatchObject({ ml: 180, caps: 3 });
    expect(won.event).toBeNull();
    expect(throwDart(won, miss)).toBe(won);
    expect(nextTurn(won)).toBe(won);
    expect(won.previous).toBe(before);
    expect(winner(correctDart(won, 0, single))).toBeNull();
  });

  it("keeps all three darts visible until handoff, counts misses and tracks rounds", () => {
    const first = throwDart(game(), single);
    expect(nextTurn(first).current).toBe(1);
    expect(nextTurn(game()).current).toBe(0);
    const full = [miss, single].reduce(throwDart, first);
    expect(throwDart(full, single)).toBe(full);
    expect(full.darts.map((d) => d.added)).toEqual([20, -20, 20]);
    const second = nextTurn(full);
    expect(second).toMatchObject({ round: 1, current: 1, darts: [] });
    expect(second.previous).toBe(full.previous);
    const again = nextTurn([miss, miss, miss].reduce(throwDart, second));
    expect(again).toMatchObject({ round: 2, current: 0, darts: [] });
    expect(again.players[0].ml).toBe(20);
  });

  it("replays later hits after an edit, without rerolling events or keeping stale steals", () => {
    const first = game([30, 48], "happyHour");
    const full = [bull, single, miss].reduce(throwDart, first);
    expect(full.players[1].ml).toBe(28);
    const corrected = correctDart(full, 0, single);
    expect(corrected.players.map((p) => p.ml)).toEqual([70, 48]);
    expect(corrected.players[0].caps).toBe(0);
    expect(corrected.event).toEqual(full.event);
    expect(corrected.seed).toBe(full.seed);
    expect(corrected.darts.map((dart) => dart.event)).toEqual(
      full.darts.map((dart) => dart.event),
    );
    expect(corrected.previous.darts).toHaveLength(2);
    expect(correctDart(corrected, 0, bull)).toEqual(full);
  });

  it("stops replay if an edited dart wins earlier than the original", () => {
    const before = game([150, 0]);
    before.players[0].caps = 2;
    const after = correctDart(
      [hit("S1"), hit("S1"), single].reduce(throwDart, before),
      0,
      single,
    );
    expect(after.darts).toHaveLength(1);
    expect(winner(after)).toBe(after.players[0]);
  });

  it("uses the chosen mode to set the chance of each of the 15 events", () => {
    expect(new Set(events).size).toBe(15);
    const rates = modes.map((mode) => {
      const draws = Array.from(
        { length: 1000 },
        (_, i) =>
          startLastOrders(players, mode, Math.floor(((i + 0.5) / 1000) * 2 ** 32)).event?.name,
      ).filter(Boolean);
      expect(new Set(draws)).toEqual(new Set(events));
      return draws.length;
    });
    expect(rates).toEqual([100, 400, 850]);
  });

  it.each([
    ["happyHour", triple, 120],
    ["frozenGlass", single, 0],
    ["frozenGlass", hit("D12"), 24],
    ["frozenGlass", bull, 50],
    ["halfMeasure", hit("S19"), 10],
    ["houseSpecial", hit("S1"), 30],
    ["houseSpecial", miss, -20],
    ["oddJob", hit("T19"), 171],
    ["oddJob", single, 20],
    ["lowBall", hit("D5"), 60],
    ["happyHour", bull, 50],
    ["happyHour", hit("25"), 25],
    ["doubleDown", hit("D18"), 76],
    ["leakyTap", hit("S5"), 0],
    ["leakyTap", triple, 50],
    ["refill", single, 40],
    ["backwardsBar", triple, 1],
    ["backwardsBar", miss, -20],
  ] as const)("applies %s to a single dart", (name, dart, added) => {
    const after = throwDart(game([12, 0], name), dart);
    expect(after.darts[0].added).toBe(added);
    expect(after.event).toBeNull();
  });

  it("can overflow on Happy Hour and halves a refill at 100 ml", () => {
    const after = throwDart(game([100, 0], "happyHour"), triple);
    expect(after.darts[0].total).toBe(220);
    expect(after.players[0].ml).toBe(100);
    expect(throwDart(game([100, 0], "refill"), hit("S7")).players[0].ml).toBe(104);
  });

  it("rotates only glass contents, steals from the fullest and floors losses at zero", () => {
    const start = game([0, 15, 155], "barrelRoll");
    start.players[1].caps = 2;
    const after = throwDart(start, single);
    expect(after.players.map((p) => [p.ml, p.caps])).toEqual([
      [0, 1],
      [0, 2],
      [15, 0],
    ]);
    expect(throwDart(game([20, 5, 65], "pickpocket"), single).players.map((p) => p.ml)).toEqual(
      [60, 5, 45],
    );
    expect(throwDart(game([20, 5, 6]), bull).players.map((p) => p.ml)).toEqual([76, 5, 0]);
    expect(throwDart(game([5, 0]), miss).players[0].ml).toBe(0);
  });

  it("passes the keg on misses, across turns and through corrections before it explodes once", () => {
    const first = game([100, 22, 18]);
    first.event = { name: "hotPotato", fuse: 4, holder: 1 };
    const full = [miss, miss, miss].reduce(throwDart, first);
    expect(full.previous.event).toEqual({ name: "hotPotato", fuse: 2, holder: 0 });
    const next = nextTurn(correctDart(full, 1, single));
    expect(next.event).toEqual({ name: "hotPotato", fuse: 1, holder: 1 });
    const after = throwDart(next, single);
    expect(after.darts[0].burst).toEqual({ player: "Player 2", lost: 22 });
    expect(after.players.map((p) => p.ml)).toEqual([80, 20, 18]);
    expect(throwDart(after, miss).darts[1].burst).toBeUndefined();
  });

  it("aims for safe singles to finish, adapts to ice, and unwinds a whole bot reply", () => {
    const first = game([0, 155]);
    first.players[1].botLevelId = 8;
    const before = [miss, miss].reduce(throwDart, first);
    const bot = nextTurn(throwDart(before, miss));
    expect(chooseLastOrdersAim(bot).kind).toBe("S");
    expect(
      chooseLastOrdersAim({ ...bot, event: { name: "frozenGlass", remaining: 1 } }).kind,
    ).toBe("D");
    const reply = [single, single, single].reduce(throwDart, bot);
    expect(correctDart(reply, 0, miss)).toBe(reply);
    expect(nextTurn(reply).previous).toBe(before);
  });

  it("counts Happy Hour across handoffs and bars a fourth dart", () => {
    const first = startLastOrders(players, "mayhem", 0);
    expect(first.event).toEqual({ name: "happyHour", remaining: 3 });
    const after = throwDart(first, hit("S10"));
    expect(after.darts[0].added).toBe(20);
    expect(after.event).toEqual({ name: "happyHour", remaining: 2 });
    const second = throwDart(nextTurn(after), single);
    expect(second.event).toEqual({ name: "happyHour", remaining: 1 });
    expect(throwDart(second, single).event?.name).not.toBe("happyHour");
  });

  it("marks three different sectors and deducts 40 ml in all their rings for six darts", () => {
    const seed = Math.floor((7.5 / events.length) * 0.85 * 2 ** 32);
    let match = startLastOrders(players, "mayhem", seed);
    if (match.event?.name !== "angryBartender") throw new Error("Missing danger sectors");
    const { sectors } = match.event;
    expect(new Set(sectors).size).toBe(3);
    expect(match.event.remaining).toBe(6);
    match.players[0].ml = 150;
    for (const prefix of ["S", "D", "T"]) {
      match = throwDart(match, hit(prefix + sectors[0]));
    }
    expect(match.players[0].ml).toBe(30);
    expect(match.event).toMatchObject({ remaining: 3, sectors });
    const safe = Array.from({ length: 20 }, (_, i) => i + 1).find((n) => !sectors.includes(n));
    const safeDart = hit("S" + safe);
    const second = [safeDart, safeDart, safeDart].reduce(throwDart, nextTurn(match));
    expect(second.players[1].ml).toBe(safe * 3);
    expect(second.event).toBeNull();
  });

  it("pours a free round once on a keg explosion and can give another player their winning cap", () => {
    const seed = Math.floor((12.5 / events.length) * 0.85 * 2 ** 32);
    const match = startLastOrders(players, "mayhem", seed);
    expect(match.event?.name).toBe("kegExplosion");
    expect(match.players.every((player) => player.ml === 20)).toBe(true);
    const poured = throwDart(match, single);
    expect(poured.players[0].ml).toBe(40);
    expect(poured.players[1].ml).toBe(20);

    const waiting = game([0, 10, 161]);
    waiting.darts = [poured.darts[0]];
    waiting.players[2].caps = 2;
    const finished = nextTurn({ ...waiting, mode: "mayhem", seed });
    expect(winner(finished)?.id).toBe(players[2].id);
    expect(throwDart(finished, single)).toBe(finished);
    expect(nextTurn(finished)).toBe(finished);
  });
});

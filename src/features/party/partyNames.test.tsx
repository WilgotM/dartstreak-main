// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import i18n, { ready } from "@/i18n";
import TrainingHub from "@/pages/TrainingHub";
import TrainingTicTacToe from "@/pages/TrainingTicTacToe";
import PartyPlayerMenu from "./PartyPlayerMenu";
import { loadPartyGroup, savePartyGroup } from "./partyNames";
import usePartyPlayers from "./usePartyPlayers";

const tv = vi.hoisted(() => ({ isTV: false }));
vi.mock("@/tv", () => tv);

const auth = vi.hoisted(() => ({
  profile: null as { display_name: string } | null,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));

beforeEach(async () => {
  await ready;
  await i18n.changeLanguage("en");
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  auth.profile = null;
  tv.isTV = false;
});

afterEach(() => {
  cleanup();
  savePartyGroup({ names: [] });
  vi.unstubAllGlobals();
});

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const names = () =>
  screen.getAllByRole<HTMLInputElement>("textbox").map((input) => input.value);
const type = (input: HTMLElement, value: string) =>
  fireEvent.change(input, { target: { value } });

it("saves a guest group once, then lets any two people play without losing the others", async () => {
  await i18n.changeLanguage("sv");
  const hub = render(<TrainingHub />, { wrapper: MemoryRouter });
  click("Lägg till spelare");
  const dialog = within(screen.getByRole("dialog"));
  const [first, second] = dialog.getAllByRole("textbox");
  type(first, " Åsa ");
  type(second, "A\u030asa");
  expect(dialog.getByRole("alert").textContent).toBe(
    i18n.t("trainingRedZone.setup.duplicateNames"),
  );
  expect(
    dialog.getByRole<HTMLButtonElement>("button", { name: "Spara" }).disabled,
  ).toBe(true);
  type(second, "Sam");
  fireEvent.keyDown(second, { key: "Enter" });
  const third = dialog.getByRole("textbox", { name: "Spelare 3" });
  expect(document.activeElement).toBe(third);
  type(third, "Kim");
  click("Flytta upp Kim");
  click("Spara");
  expect(screen.getByText("Åsa, Kim, Sam")).toBeTruthy();
  expect(document.querySelector("a.game-tic-tac-toe")).toBeNull();
  expect(document.querySelector("a.game-4-in-a-row")).toBeNull();
  click("3 spelare");
  fireEvent.click(screen.getByRole("checkbox", { name: "Kim spelar" }));
  click("Spara");
  expect(document.querySelector("a.game-tic-tac-toe")).toBeTruthy();
  hub.unmount();
  const grid = render(<TrainingTicTacToe />, { wrapper: MemoryRouter });
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(
    Array.from(
      document.querySelectorAll(".party-player-name"),
      (el) => el.textContent,
    ),
  ).toEqual(["Åsa", "Sam"]);
  expect(screen.queryByRole("radio", { name: /Dartbot/ })).toBeNull();
  grid.unmount();
  expect(loadPartyGroup().names).toEqual(["Åsa", "Kim", "Sam"]);
});

it("offers the same list in settings, discards cancelled edits and clears only on save", () => {
  auth.profile = { display_name: "Mika" };
  render(<PartyPlayerMenu settings />);
  click("Party game players Add player");
  expect(names()).toEqual(["Mika", ""]);
  type(screen.getByRole("textbox", { name: "Player 2" }), "Sam");
  click("Save");
  click("Party game players 2 players");
  type(screen.getByRole("textbox", { name: "Player 1" }), "  ");
  expect(screen.getByRole("alert").textContent).toBe(
    "Enter a name or remove the row.",
  );
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled,
  ).toBe(true);
  type(screen.getByRole("textbox", { name: "Player 1" }), "Mika");
  click("Remove Mika");
  expect(names()).toEqual(["Sam"]);
  click("Close");
  click("Party game players 2 players");
  expect(names()).toEqual(["Mika", "Sam"]);
  click("Clear list");
  expect(loadPartyGroup().names).toEqual(["Mika", "Sam"]);
  click("Save");
  expect(loadPartyGroup().names).toEqual([]);
});

it("asks before entry if no group is saved and rejects too many players", () => {
  render(
    <MemoryRouter initialEntries={["/training/tic-tac-toe"]}>
      <TrainingHub />
    </MemoryRouter>,
  );
  const dialog = within(screen.getByRole("dialog"));
  const [first, second] = dialog.getAllByRole("textbox");
  type(first, "Lou");
  const save = dialog.getByRole<HTMLButtonElement>("button", { name: "Save" });
  expect(save.disabled).toBe(true);
  type(second, "Kim");
  expect(save.disabled).toBe(false);
  click("Add player");
  type(dialog.getByRole("textbox", { name: "Player 3" }), "Sam");
  expect(save.disabled).toBe(true);
});

it.each(["4-in-a-row", "tic-tac-toe"])(
  "blocks direct entry to %s for three people",
  (slug) => {
    savePartyGroup({ names: ["Jo", "Kim", "Mika"] });
    render(
      <MemoryRouter initialEntries={["/training/" + slug]}>
        <Routes>
          <Route path="/training" element={<TrainingHub />} />
          <Route element={<TrainingHub />}>
            <Route
              path={"/training/" + slug}
              element={<button>Start</button>}
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText("Start")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Jo, Kim, Mika")).toBeTruthy();
  },
);

it("remembers the first lobby selection, including the bot", () => {
  const { result } = renderHook(() => usePartyPlayers("trainingMiniGolf"));
  act(() => result.current.updatePlayer("A", { name: " Liv " }));
  act(() => result.current.dartbot.onEnabledChange(true));
  act(() => result.current.remember());
  const next = renderHook(() => usePartyPlayers("trainingTicTacToe"));
  expect(next.result.current.configured).toBe(true);
  expect(next.result.current.players.map((p) => p.name)).toEqual([
    "Liv",
    "Dartbot",
  ]);
  expect(next.result.current.players[1].botLevelId).toBe(
    result.current.dartbot.levelId,
  );
});

it("stops at eight people in the editor and does not replace anyone for a ninth guest", () => {
  const view = render(<PartyPlayerMenu />);
  click("Add players");
  for (let i = 2; i < 8; i++) click("Add player");
  expect(screen.queryByRole("button", { name: "Add player" })).toBeNull();
  const group = ["Ava", "Bo", "Clara", "Dani", "Ella", "Fred", "Gus", "Hana"];
  screen.getAllByRole("textbox").forEach((input, i) => type(input, group[i]));
  click("Save");
  expect(loadPartyGroup().names).toEqual(group);
  view.unmount();
});

it.each([
  "trainingRedZone",
  "trainingLastOrders",
  "trainingMiniGolf",
  "trainingMiniGolf3d",
  "trainingStackAttack",
  "trainingCurling",
  "trainingBoardIsLava",
  "trainingFleetHunter",
  "trainingFourInARow",
  "trainingTicTacToe",
] as const)("uses the right number of slots and stable sides in %s", (game) => {
  const group = ["Ava", "Bo", "Clara", "Dani", "Ella", "Fred", "Gus", "Hana"];
  savePartyGroup({ names: group });
  const { result } = renderHook(() => usePartyPlayers(game));
  const pair = game === "trainingTicTacToe" || game === "trainingFourInARow";
  const players = result.current.players;
  expect(players.map((p) => p.name)).toEqual(group);
  expect(players.slice(0, 2).map((p) => p.id)).toEqual(["A", "B"]);
  expect(new Set(players.map((p) => p.id)).size).toBe(players.length);
  expect(new Set(players.map((p) => p.color)).size).toBe(players.length);
  expect(result.current.canAdd).toBe(false);
  expect(result.current.canRemove).toBe(false);
  expect(Boolean(result.current.error)).toBe(pair);
});

it("never fills a missing seat silently", () => {
  savePartyGroup({ names: ["Lou"] });
  const { result } = renderHook(() => usePartyPlayers("trainingLastOrders"));
  expect(result.current.players.map((p) => p.name)).toEqual(["Lou"]);
  expect(result.current.error).toBeTruthy();
});

it("ignores damaged storage and carries names across routes when writes are blocked", () => {
  for (const bad of [
    "{",
    "null",
    "[1,2]",
    '["Jo"," jo "]',
    '[" "]',
    '["Alva",{}]',
  ]) {
    vi.stubGlobal("localStorage", { getItem: () => bad });
    expect(loadPartyGroup().names).toEqual([]);
  }
  vi.stubGlobal("localStorage", undefined);
  expect(savePartyGroup({ names: ["Lina", "Tom"] })).toBe(false);
  const { result } = renderHook(() => usePartyPlayers("trainingMiniGolf"));
  expect(result.current.players.map((p) => p.name)).toEqual(["Lina", "Tom"]);
});

it("lets TV players choose a pair in turn order and keeps the others for later", () => {
  tv.isTV = true;
  savePartyGroup({ names: ["Liv", "Sam", "Jo"], inactive: ["Jo"] });
  const menu = render(<PartyPlayerMenu />);
  click("2 players");
  expect(document.activeElement?.textContent).toContain("Liv");
  click("Jo");
  click("Save");
  menu.unmount();
  const view = render(
    <MemoryRouter initialEntries={["/training/4-in-a-row"]}>
      <Routes>
        <Route element={<TrainingHub />}>
          <Route path="/training/4-in-a-row" element={<button>Start</button>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByRole("alert")).toBeTruthy();
  click("Clear selection");
  click("Jo");
  click("Liv");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Sam" }).disabled).toBe(true);
  click("Save");
  expect(screen.getByText("Start")).toBeTruthy();
  expect(loadPartyGroup().names).toEqual(["Jo", "Liv"]);
  view.unmount();
  render(<PartyPlayerMenu />);
  click("2 players");
  expect(screen.getByRole("button", { name: "Sam", pressed: false })).toBeTruthy();
  click("Forget all names");
  click("Close");
  expect(loadPartyGroup().recent).toContain("Sam");
  click("2 players");
  click("Forget all names");
  click("Save");
  expect(loadPartyGroup()).toEqual({ names: [] });
});

it("adds unique names in a TV lobby and opens the keyboard only on request", async () => {
  tv.isTV = true;
  await i18n.changeLanguage("sv");
  render(
    <MemoryRouter initialEntries={["/training/bowling"]}>
      <TrainingHub />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("textbox")).toBeNull();
  click("Lägg till spelare");
  const input = screen.getByRole("textbox", { name: "Nytt namn" });
  expect(document.activeElement).toBe(input);
  type(input, " Åsa ");
  fireEvent.submit(input.closest("form"));
  click("Lägg till spelare");
  type(screen.getByRole("textbox"), "a\u030asa");
  expect(screen.getByRole("alert")).toBeTruthy();
  click("Avbryt");
  click("Spara");
  expect(loadPartyGroup().names).toEqual(["Åsa"]);
});

it("updates the TV shelf focus immediately and only previews the last rapid selection", () => {
  tv.isTV = true;
  vi.useFakeTimers();
  try {
    const { container } = render(<TrainingHub />, { wrapper: MemoryRouter });
    const tiles = container.querySelectorAll<HTMLAnchorElement>(".game-link");
    expect(tiles.length).toBe(12);
    expect(container.querySelector(".game-golf")?.getAttribute("href")).toBe("/training/golf");
    expect(container.querySelector(".game-stack-attack")?.getAttribute("href")).toBe("/training/stack-attack");
    expect(container.querySelector(".game-curling")?.getAttribute("href")).toBe("/training/curling");
    const title = () => container.querySelector(".tv-feature h2")?.textContent;
    const initial = title();
    act(() => tiles[2].focus());
    act(() => tiles[7].focus());
    expect(tiles[7].dataset.current).toBe("true");
    expect(document.activeElement).toBe(tiles[7]);
    expect(title()).toBe(initial);
    act(() => vi.advanceTimersByTime(180));
    expect(title()).toBe(tiles[7].querySelector("h2")?.textContent);
  } finally {
    vi.useRealTimers();
  }
});

it("takes Down to Save and Up back to the same TV player", () => {
  tv.isTV = true;
  savePartyGroup({ names: ["Alex", "Sam"], recent: ["Kim"] });
  render(<PartyPlayerMenu />);
  click("2 players");
  const sam = screen.getByRole("button", { name: "Sam" });
  const save = screen.getByRole("button", { name: "Save" });
  sam.focus();
  fireEvent.keyDown(sam, { key: "ArrowDown" });
  expect(document.activeElement).toBe(save);
  fireEvent.keyDown(save, { key: "ArrowUp" });
  expect(document.activeElement).toBe(sam);
  click("Alex");
  click("Kim");
  const order = document.querySelectorAll(".tv-order bdi");
  expect(Array.from(order, (item) => item.textContent)).toEqual(["Sam", "Kim"]);
});

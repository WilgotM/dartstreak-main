// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { distance, gameNeighbor } from "./tvNavigation";
import { watchTVUpdates } from "./tvUpdates";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it("keeps arrow navigation in the same row or column", () => {
  const centre = new DOMRect(400, 180, 380, 132);
  const below = new DOMRect(400, 330, 380, 132);
  const right = new DOMRect(800, 180, 380, 132);
  const diagonal = new DOMRect(800, 330, 380, 132);
  expect(distance(centre, below, "ArrowDown")).toBeLessThan(
    distance(centre, diagonal, "ArrowDown"),
  );
  expect(distance(centre, right, "ArrowRight")).toBeLessThan(
    distance(centre, diagonal, "ArrowRight"),
  );
  expect(distance(centre, right, "ArrowLeft")).toBe(Infinity);
  expect(distance(below, centre, "ArrowUp")).toBe(
    distance(centre, below, "ArrowDown"),
  );
});

it("rechecks the idle hub before applying a newer TV build", async () => {
  const reload = vi.fn();
  vi.stubGlobal("location", { origin: "https://dartstreak.pages.dev", reload });
  const html = (hash: string) =>
    '<script type="module" src="/assets/index-' + hash + '.js"></script>';
  document.body.innerHTML = html("current");
  const fetch = vi.fn(async () => ({
    ok: true,
    text: async () => html("next"),
  }));
  vi.stubGlobal("fetch", fetch);
  watchTVUpdates();
  const resume = () => document.dispatchEvent(new Event("visibilitychange"));
  resume();
  expect(fetch).not.toHaveBeenCalled();
  document.body.insertAdjacentHTML(
    "beforeend",
    '<div class="game-list"></div>',
  );
  resume();
  const dialog = document.createElement("dialog");
  dialog.open = true;
  document.body.append(dialog);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(reload).not.toHaveBeenCalled();
  dialog.remove();
  resume();
  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
});

it("keeps shelf edges stable and exits vertically to the menus", () => {
  for (let i = 0; i < 9; i++) {
    expect(gameNeighbor(i, "ArrowLeft", 9)).toBe(Math.max(0, i - 1));
    expect(gameNeighbor(i, "ArrowRight", 9)).toBe(Math.min(8, i + 1));
    expect(gameNeighbor(i, "ArrowUp", 9)).toBeNull();
    expect(gameNeighbor(i, "ArrowDown", 9)).toBeNull();
  }
});

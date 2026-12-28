// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Board from "./Board";
import { startGame } from "./game";

vi.mock("@/tv", () => ({ isTV: true }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("./scene", () => ({
  mountScene: () => ({ update: vi.fn(), dispose: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("falls back to the flat board when WebGL startup stalls on TV", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("WebGL2RenderingContext", class {});
  vi.stubGlobal("ResizeObserver", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(Object.create(null));
  const game = startGame([{ id: "A", name: "Ada", color: "#fff" }], "novice");
  const { container } = render(
    <Board
      game={game}
      feedback={null}
      paused={false}
      practice={false}
      manual={false}
      onThrow={vi.fn()}
    />,
  );
  expect(screen.getByText("common.loading")).toBeTruthy();
  expect(container.querySelector(".lava-flat")).toBeNull();
  await act(async () => {
    vi.advanceTimersByTime(5000);
  });
  expect(screen.queryByText("common.loading")).toBeNull();
  expect(container.querySelector(".lava-flat")).toBeTruthy();
});

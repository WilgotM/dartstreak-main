// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Compass } from "./Compass";
import { strokeAt } from "./physics";

vi.mock("@/tv", () => ({ isTV: true }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

it("reserves arrows for navigation until OK, then adjusts and confirms a single correction", () => {
  const aim = strokeAt(0, 0.6);
  const move = vi.fn(),
    save = vi.fn();
  const dial = (shot: typeof aim) => (
    <Compass preview size={304} aim={shot} onAim={move} onStroke={save} />
  );
  const { rerender } = render(dial(aim));
  const pad = screen.getByRole("button");
  const key = (key: string) => fireEvent.keyDown(pad, { key });
  expect(key("ArrowUp")).toBe(true);
  key("Enter");
  expect(save).not.toHaveBeenCalled();
  expect(key("ArrowUp")).toBe(false);
  const next = move.mock.calls[0][0];
  expect(next.power * 170).toBeCloseTo(102.5);
  rerender(dial(next));
  key("Escape");
  expect(key("ArrowLeft")).toBe(true);
  key("Enter");
  key("ArrowRight");
  const rotated = move.mock.calls[1][0];
  expect(rotated.angle).toBeCloseTo(Math.PI / 720);
  rerender(dial(rotated));
  key("Enter");
  expect(save).toHaveBeenCalledExactlyOnceWith(rotated);
});

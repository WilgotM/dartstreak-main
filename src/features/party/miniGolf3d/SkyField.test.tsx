// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import useGolfSession from "../miniGolf/useGolfSession";
import { playStroke } from "../miniGolf/game";
import { strokeAt } from "../miniGolf/physics";
import { defaultAim, startSkyGolf } from "./game";
import type { RoundView } from "./camera";
import SkyField from "./SkyField";

vi.mock("three/webgpu", () => import("three"));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/features/scoring/useBoard", () => ({
  useBoard: () => ({ automatic: true }),
  useBoardState: () => ({ darts: [], status: "ready" }),
}));

afterEach(cleanup);

it("replaces the drive guide with one calibrated board and restores it after overview", () => {
  const game = startSkyGolf([{ id: "p", name: "Player", color: "#fff" }]);
  const hole = game.courses[0];
  const drive = defaultAim(hole, hole.path[0]);
  const approach = playStroke(game, strokeAt(drive.angle - 0.12, 0.678));
  const scene = { current: null as RoundView | null };
  function Field() {
    const match = useGolfSession(() => approach, false);
    return <SkyField match={match} scene={scene} />;
  }
  const { container } = render(<Field />);
  const start = approach.players[0].pos;
  const pin = defaultAim(hole, start);
  const board = () => container.querySelector('.mg3-frame .mg-aim[data-putting="true"]');
  expect(scene.current.putt.start).toBe(start);
  expect(scene.current.aim).toBeNull();
  expect(container.querySelector(".mg3-wheel, .mg-shoot, .mg-readout")).toBeNull();
  expect(board().querySelectorAll("text")).toHaveLength(20);
  const cup = board().querySelector("ellipse");
  expect(Number(cup.getAttribute("cx"))).toBeCloseTo(
    100 * pin.power * Math.cos(pin.angle),
  );
  expect(Number(cup.getAttribute("cy"))).toBeCloseTo(
    100 * pin.power * Math.sin(pin.angle),
  );
  fireEvent.keyDown(window, { key: "c" });
  expect(scene.current.mode).toBe("overview");
  expect(scene.current.aim).toBeNull();
  expect(container.querySelector(".mg-aim")).toBeNull();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(scene.current.mode).toBe("play");
  expect(board()).toBeTruthy();
});

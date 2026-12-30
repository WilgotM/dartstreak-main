// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CourseImage from "./CourseImage";
import { courseImage } from "./menu";

vi.mock("three/webgpu", async () => ({ Vector3: (await import("three")).Vector3 }));

function pendingImage() {
  let resolve: () => void;
  let reject: () => void;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}
const requests = new Map<string, ReturnType<typeof pendingImage>>();
const shown = () => document.querySelector(".mg3-picture img")?.getAttribute("src");

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Image", function () {
    const image = document.createElement("img");
    image.decode = () => {
      const request = pendingImage();
      requests.set(image.getAttribute("src"), request);
      return request.promise;
    };
    return image;
  });
});
afterEach(() => {
  cleanup();
  requests.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("starts at full resolution and shows a decoded neighbor without a thumbnail or delay", async () => {
  const { rerender } = render(<CourseImage tour="sky" preview={2} track="worlds" />);
  expect([...requests.keys()]).toEqual([courseImage("loop")]);
  await act(async () => requests.get(courseImage("loop")).resolve());
  const first = document.querySelector(".mg3-picture img");
  expect(shown()).toBe(courseImage("loop"));
  expect(requests.size).toBe(3);
  const next = requests.get(courseImage("press"));
  await act(async () => next.resolve());
  await act(async () => rerender(<CourseImage tour="candy" preview={0} track="worlds" />));
  expect(shown()).toBe(courseImage("press"));
  expect(requests.get(courseImage("press"))).toBe(next);
  vi.advanceTimersByTime(200);
  await act(async () => rerender(<CourseImage tour="sky" preview={2} track="worlds" />));
  expect(document.querySelector(".mg3-picture img")).toBe(first);
});

it("keeps the previous sharp image until the latest selection is decoded", async () => {
  const { rerender } = render(<CourseImage tour="sky" preview={2} />);
  await act(async () => requests.get(courseImage("loop")).resolve());
  rerender(<CourseImage tour="sky" preview={3} />);
  expect(shown()).toBe(courseImage("loop"));
  rerender(<CourseImage tour="sky" preview={4} />);
  await act(async () => requests.get(courseImage("pinball")).resolve());
  expect(shown()).toBe(courseImage("pinball"));
  await act(async () => requests.get(courseImage("spiral")).resolve());
  expect(shown()).toBe(courseImage("pinball"));
  expect([...requests.keys()].some((src) => src.endsWith("-sm.webp"))).toBe(false);
});

it("retries a failed preload before falling back to the thumbnail for that course", async () => {
  const { rerender } = render(<CourseImage tour="sky" preview={2} />);
  await act(async () => requests.get(courseImage("loop")).resolve());
  const preload = requests.get(courseImage("press"));
  await act(async () => preload.reject());
  rerender(<CourseImage tour="candy" preview={0} />);
  expect(shown()).toBe(courseImage("loop"));
  expect(requests.get(courseImage("press"))).not.toBe(preload);
  await act(async () => requests.get(courseImage("press")).reject());
  await act(async () => requests.get(courseImage("press", true)).resolve());
  expect(shown()).toBe(courseImage("press", true));
});

it("skips intermediate TV artwork during held arrows and cancels work on exit", async () => {
  const { rerender, unmount } = render(<CourseImage tour="sky" preview={0} track="holes" />);
  await act(async () => requests.get(courseImage("mill")).resolve());
  vi.advanceTimersByTime(200);
  for (const preview of [1, 2, 3]) {
    rerender(<CourseImage tour="sky" preview={preview} track="holes" />);
    vi.advanceTimersByTime(35);
  }
  expect(requests.has(courseImage("loop"))).toBe(false);
  expect(shown()).toBe(courseImage("mill"));
  vi.advanceTimersByTime(100);
  await act(async () => requests.get(courseImage("spiral")).resolve());
  expect(shown()).toBe(courseImage("spiral"));
  rerender(<CourseImage tour="candy" preview={0} track="worlds" />);
  unmount();
  vi.runAllTimers();
  expect(requests.has(courseImage("beetles"))).toBe(false);
});

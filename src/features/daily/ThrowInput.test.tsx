// @vitest-environment jsdom
import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import ThrowInput from "@/components/ThrowInput";
import {
  isDartScore,
  type CompleteRound,
} from "@/features/daily/useDailyRound";

const storage = vi.hoisted(() => ({ from: vi.fn(), upload: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage } }));

const getUserMedia = vi.fn();
const onCancel = vi.fn();
const onComplete = vi.fn<CompleteRound>();
const props = {
  leagueId: "league",
  userId: "player",
  throwDate: "2026-03-21",
  onComplete,
  onCancel,
};
const track = {
  stop: vi.fn(),
  readyState: "live",
  onended: null as (() => void) | null,
};
const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
const originalDevices = Object.getOwnPropertyDescriptor(
  navigator,
  "mediaDevices",
);

class Recorder {
  static current: Recorder;
  static isTypeSupported = (type: string) => type === "video/mp4";
  mimeType: string;
  state = "inactive";
  data = "recording";
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;
  onerror?: () => void;
  constructor(_stream: MediaStream, options: MediaRecorderOptions) {
    Recorder.current = this;
    this.mimeType = options.mimeType;
  }
  start() {
    this.state = "recording";
  }
  stop = vi.fn(() => {
    this.state = "inactive";
    this.ondataavailable?.({
      data: new Blob([this.data], { type: this.mimeType }),
    });
    this.onstop?.();
  });
}

class Recognition {
  static current: Recognition;
  onstart?: () => void;
  onresult?: (event: { resultIndex: number; results: unknown[] }) => void;
  start() {
    Recognition.current = this;
    this.onstart?.();
  }
  abort = vi.fn();
  scores(...values: number[]) {
    const results = values.map((score) =>
      Object.assign([{ transcript: String(score), confidence: 1 }], {
        isFinal: true,
      }),
    );
    this.onresult?.({ resultIndex: 0, results });
  }
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-03-21T23:59:30Z"));
  vi.resetAllMocks();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  getUserMedia.mockResolvedValue(stream);
  vi.stubGlobal("MediaRecorder", Recorder);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  storage.from.mockReturnValue(storage);
  storage.upload.mockResolvedValue({ error: null });
  onComplete.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (originalDevices)
    Object.defineProperty(navigator, "mediaDevices", originalDevices);
  else Reflect.deleteProperty(navigator, "mediaDevices");
});

const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.click(button(name));
const pressAsync = async (name: string) =>
  act(async () => {
    press(name);
  });
const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const enterNine = () => {
  const field = button("20");
  for (let i = 0; i < 9; i++) fireEvent.click(field);
};
const openCamera = async () => {
  render(
    <StrictMode>
      <ThrowInput {...props} />
    </StrictMode>,
  );
  await pressAsync("Start Camera");
};

describe("Daily darts", () => {
  it("accepts only possible single-dart scores", () => {
    const valid = new Set([0, 25, 50]);
    for (let n = 1; n <= 20; n++) [1, 2, 3].forEach((m) => valid.add(n * m));
    for (let score = -1; score <= 61; score++)
      expect(isDartScore(score)).toBe(valid.has(score));
    for (const invalid of [0.5, 11.5, NaN, Infinity])
      expect(isDartScore(invalid)).toBe(false);
  });

  it("keeps the camera off, resets each multiplier and lets the ninth dart be undone", async () => {
    render(<ThrowInput {...props} cameraRequired={false} />);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.getByRole("timer").textContent).toBe("5:00");
    fireEvent.click(screen.getByText("Triple"));
    press("Triple 20");
    press("19");
    fireEvent.click(screen.getByText("Double"));
    press("Double 8");
    fireEvent.click(screen.getByText("Triple"));
    press("Miss");
    press("1");
    press("25");
    press("Bull 50");
    press("2");
    press("10");
    expect(screen.getByText("Check your score")).toBeTruthy();
    press("Undo");
    expect(screen.queryByText("Check your score")).toBeNull();
    press("11");
    await pressAsync("Submit score");
    expect(onComplete).toHaveBeenCalledWith(
      [60, 19, 16, 0, 1, 25, 50, 2, 11],
      undefined,
    );
    expect(storage.from).not.toHaveBeenCalled();
  });

  it("requires mic opt-in and caps a burst of voice results at nine legal darts", async () => {
    const start = vi.spyOn(Recognition.prototype, "start");
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubGlobal("SpeechRecognition", Recognition);
    render(<ThrowInput {...props} cameraRequired={false} />);
    expect(start).not.toHaveBeenCalled();
    press("Tap to enable voice input");
    expect(start).toHaveBeenCalledOnce();
    act(() =>
      Recognition.current.scores(60, 59, 0, 20, 13, 30, 25, 50, 8, 24, 10),
    );
    expect(Recognition.current.abort).toHaveBeenCalledOnce();
    await pressAsync("Submit score");
    expect(onComplete).toHaveBeenCalledWith(
      [60, 0, 20, 13, 30, 25, 50, 8, 24],
      undefined,
    );
  });

  it("prevents a second submit in flight and keeps the scores after a rejected save", async () => {
    let reject: () => void;
    onComplete.mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    );
    render(<ThrowInput {...props} cameraRequired={false} />);
    enterNine();
    const submit = button("Submit score");
    act(() => {
      fireEvent.click(submit);
      fireEvent.click(submit);
    });
    expect(onComplete).toHaveBeenCalledOnce();
    tick(301_000);
    await act(async () => {
      reject();
    });
    expect(screen.getByRole("alert").textContent).toContain("couldn’t confirm");
    await pressAsync("Try again");
    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(onComplete.mock.calls[0]).toEqual(onComplete.mock.calls[1]);
  });

  it("uses a real deadline after sleep and starts over without reloading", () => {
    render(<ThrowInput {...props} cameraRequired={false} />);
    press("20");
    vi.setSystemTime(Date.now() + 300_000);
    press("19");
    expect(screen.getByText("Time's up!")).toBeTruthy();
    press("Try again");
    expect(screen.getByRole("timer").textContent).toBe("5:00");
    expect(button("Undo").hasAttribute("disabled")).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("confirms a discard and keeps the attempt if the player changes their mind", () => {
    render(<ThrowInput {...props} cameraRequired={false} />);
    press("15");
    press("Close");
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    press("Cancel");
    expect(onCancel).not.toHaveBeenCalled();
    expect(button("Undo").hasAttribute("disabled")).toBe(false);
    press("Close");
    press("Discard");
    expect(onCancel).toHaveBeenCalledOnce();
  });
});

describe("Daily camera verification", () => {
  it("waits for consent, requests silent rear-facing video and starts the clock only when recording", async () => {
    const { unmount } = render(<ThrowInput {...props} />);
    tick(330_000);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.getByText(/silent video/)).toBeTruthy();
    await pressAsync("Start Camera");
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: expect.objectContaining({ facingMode: { ideal: "environment" } }),
    });
    expect(screen.getByRole("timer").textContent).toBe("5:00");
    const preview = screen.getByLabelText(
      "Recording without sound",
    ) as HTMLVideoElement;
    expect(preview.srcObject).toBe(stream);
    expect(preview.playsInline && preview.muted).toBe(true);
    press("Enlarge camera view");
    press("Reduce camera view");
    expect(getUserMedia).toHaveBeenCalledOnce();
    unmount();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(preview.srcObject).toBeNull();
  });

  it("does not re-prompt on denial and lets the player retry or leave", async () => {
    getUserMedia.mockRejectedValueOnce(
      new DOMException("Denied", "NotAllowedError"),
    );
    await openCamera();
    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert").textContent).toContain(
      "permission denied",
    );
    expect(screen.queryByRole("timer")).toBeNull();
    await pressAsync("Try again");
    expect(screen.getByRole("timer")).toBeTruthy();
    press("Close");
    expect(onCancel).toHaveBeenCalledOnce();
    expect(track.stop).toHaveBeenCalledOnce();
  });

  it("releases a late permission grant after cancellation without starting a round", async () => {
    let grant: (value: typeof stream) => void;
    getUserMedia.mockReturnValueOnce(
      new Promise((resolve) => {
        grant = resolve;
      }),
    );
    render(<ThrowInput {...props} />);
    press("Start Camera");
    press("Cancel");
    await act(async () => {
      grant(stream);
    });
    expect(track.stop).toHaveBeenCalledOnce();
    expect(screen.queryByRole("timer")).toBeNull();
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("reuses the same recording and original league date through an upload failure and a save failure", async () => {
    storage.upload.mockResolvedValueOnce({ error: new Error("offline") });
    onComplete.mockRejectedValueOnce(new Error("offline"));
    const { rerender } = render(<ThrowInput {...props} />);
    await pressAsync("Start Camera");
    tick(60_000);
    rerender(<ThrowInput {...props} throwDate="2026-03-22" />);
    enterNine();
    await pressAsync("Submit score");
    expect(Recorder.current.stop).toHaveBeenCalledOnce();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(storage.from).toHaveBeenCalledWith("throw-videos");
    const path = "league/player/2026-03-21.webm";
    expect(storage.upload).toHaveBeenCalledWith(path, expect.any(Blob), {
      upsert: true,
      contentType: "video/mp4",
    });
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("didn’t upload");
    tick(300_000);
    await pressAsync("Try again");
    expect(storage.upload.mock.calls[1][1]).toBe(
      storage.upload.mock.calls[0][1],
    );
    expect(screen.getByRole("alert").textContent).toContain("couldn’t confirm");
    await pressAsync("Try again");
    expect(storage.upload).toHaveBeenCalledTimes(2);
    expect(Recorder.current.stop).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenLastCalledWith(Array(9).fill(20), path);
  });

  it("rejects an empty video and releases the camera", async () => {
    await openCamera();
    Recorder.current.data = "";
    enterNine();
    await pressAsync("Submit score");
    expect(screen.getByRole("alert").textContent).toContain("couldn’t record");
    expect(track.stop).toHaveBeenCalledOnce();
    expect(storage.upload).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("stops a failed recording without accepting further scores", async () => {
    await openCamera();
    press("20");
    act(() => track.onended?.());
    expect(screen.queryByRole("timer")).toBeNull();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(screen.getByText("Camera error")).toBeTruthy();
    press("Cancel");
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("closes every track at expiry and requests a fresh stream on retry", async () => {
    await openCamera();
    tick(300_000);
    expect(screen.getByText("Time's up!")).toBeTruthy();
    expect(track.stop).toHaveBeenCalledOnce();
    await pressAsync("Try again");
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("timer").textContent).toBe("5:00");
    expect(storage.upload).not.toHaveBeenCalled();
  });
});

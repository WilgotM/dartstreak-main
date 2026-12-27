import { useCallback, useEffect, useRef, useState } from "react";

type CameraError =
  | "denied"
  | "missing"
  | "busy"
  | "insecure"
  | "unsupported"
  | "failed"
  | "interrupted";
type CameraState =
  | {
      status: "idle" | "requesting" | "recording" | "stopping" | "finished";
      error?: never;
    }
  | { status: "error"; error: CameraError };

interface Capture {
  stream?: MediaStream;
  recorder?: MediaRecorder;
  chunks: Blob[];
  result?: Promise<Blob | null>;
  resolve?: (video: Blob | null) => void;
  timeout?: number;
}

const formats = ["video/webm;codecs=vp8", "video/webm", "video/mp4"];

function accessError(error: unknown): CameraError {
  switch ((error as Error)?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
      return "missing";
    case "NotReadableError":
      return "busy";
    case "NotSupportedError":
      return "unsupported";
    default:
      return "failed";
  }
}

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) {
    track.onended = null;
    track.stop();
  }
}

/** One owner for the permission request, preview and silent recording. */
export function useCamera() {
  const preview = useRef<HTMLVideoElement | null>(null);
  const current = useRef<Capture | null>(null);
  const [state, setState] = useState<CameraState>({ status: "idle" });

  const release = useCallback((video: Blob | null = null) => {
    const capture = current.current;
    if (!capture) return;
    current.current = null;

    window.clearTimeout(capture.timeout);
    const { recorder, stream } = capture;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // A device can disappear before its recorder reports "inactive".
        }
      }
    }
    if (stream) stopTracks(stream);
    if (preview.current) preview.current.srcObject = null;
    capture.chunks = [];
    capture.resolve?.(video);
  }, []);

  const discardRecording = useCallback(() => {
    release();
    setState({ status: "idle" });
  }, [release]);

  const fail = useCallback(
    (error: CameraError) => {
      release();
      setState({ status: "error", error });
    },
    [release],
  );

  useEffect(() => {
    const handlePageHide = () => {
      // A page put into the back/forward cache may never unmount.
      if (current.current) fail("interrupted");
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      release();
    };
  }, [fail, release]);

  const videoRef = useCallback((element: HTMLVideoElement | null) => {
    if (preview.current) preview.current.srcObject = null;
    preview.current = element;
    const stream = current.current?.stream;
    if (!element || !stream) return;
    element.muted = true;
    element.srcObject = stream;
    element.play()?.catch(() => {
      // iOS Low Power Mode can require the user to start playback manually.
      if (element.srcObject === stream) element.controls = true;
    });
  }, []);

  const startRecording = useCallback(async () => {
    if (current.current) return;
    if (window.isSecureContext === false) return fail("insecure");
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      return fail("unsupported");
    }

    const capture: Capture = { chunks: [] };
    current.current = capture;
    setState({ status: "requesting" });

    try {
      // All constraints are preferences. A missing rear camera must not trigger
      // a second permissions prompt, and the optional mic is entirely separate.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15 },
        },
      });
      if (current.current !== capture) {
        stopTracks(stream);
        return;
      }

      capture.stream = stream;
      const track = stream.getVideoTracks()[0];
      if (!track || track.readyState === "ended") return fail("missing");

      const mimeType = formats.find((type) =>
        MediaRecorder.isTypeSupported?.(type),
      );
      const recorder = new MediaRecorder(stream, {
        ...(mimeType && { mimeType }),
        videoBitsPerSecond: 300_000,
      });
      capture.recorder = recorder;

      const interrupted = () => {
        if (current.current === capture) fail("interrupted");
      };
      track.onended = interrupted;
      recorder.onerror = interrupted;
      recorder.ondataavailable = ({ data }) => {
        if (current.current === capture && data.size) capture.chunks.push(data);
      };
      recorder.onstop = () => {
        if (current.current !== capture) return;
        // An unsolicited stop (including OS interruption) cannot verify a round.
        if (!capture.resolve || !capture.chunks.length) return interrupted();
        const type = (
          recorder.mimeType ||
          capture.chunks[0].type ||
          mimeType ||
          "video/webm"
        ).split(";")[0];
        if (!type.startsWith("video/")) return interrupted();
        release(new Blob(capture.chunks, { type }));
        setState({ status: "finished" });
      };

      recorder.start(1000);
      if (current.current !== capture) return;
      if (preview.current) videoRef(preview.current);
      setState({ status: "recording" });
    } catch (error) {
      if (current.current === capture) fail(accessError(error));
    }
  }, [fail, release, videoRef]);

  const stopRecording = useCallback((): Promise<Blob | null> => {
    const capture = current.current;
    if (capture?.result) return capture.result;
    const recorder = capture?.recorder;
    const track = capture?.stream?.getVideoTracks()[0];
    if (
      !recorder ||
      recorder.state !== "recording" ||
      !track ||
      track.readyState === "ended" ||
      track.muted
    ) {
      fail("interrupted");
      return Promise.resolve(null);
    }

    setState({ status: "stopping" });
    capture.result = new Promise((resolve) => {
      capture.resolve = resolve;
      // Some mobile implementations never send a final event after interruption.
      capture.timeout = window.setTimeout(() => {
        if (current.current === capture) fail("interrupted");
      }, 10_000);
      try {
        recorder.stop();
      } catch {
        fail("interrupted");
      }
    });
    return capture.result;
  }, [fail]);

  return {
    status: state.status,
    cameraError: state.error,
    hasCamera: state.status === "recording" || state.status === "stopping",
    isRecording: state.status === "recording",
    videoRef,
    startRecording,
    stopRecording,
    discardRecording,
  };
}

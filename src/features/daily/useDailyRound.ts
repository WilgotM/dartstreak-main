import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Multiplier = 1 | 2 | 3;
export type CompleteRound = (
  scores: number[],
  videoUrl?: string,
) => Promise<void>;
export const DART_COUNT = 9;
export const ROUND_SECONDS = 5 * 60;

type Stage =
  "editing" | "uploading" | "saving" | "uploadFailed" | "saveFailed" | "saved";

interface RoundOptions {
  videoPath?: string;
  stopRecording: () => Promise<Blob | null>;
  onComplete: CompleteRound;
  onExpire: () => void;
}

export function isDartScore(score: number) {
  return (
    Number.isInteger(score) &&
    score >= 0 &&
    (score <= 20 ||
      score === 25 ||
      score === 50 ||
      (score <= 40 && score % 2 === 0) ||
      (score <= 60 && score % 3 === 0))
  );
}

export default function useDailyRound({
  videoPath,
  stopRecording,
  onComplete,
  onExpire,
}: RoundOptions) {
  const [scores, setScores] = useState<number[]>([]);
  const [multiplier, setMultiplier] = useState<Multiplier>(1);
  const [deadline] = useState(() => Date.now() + ROUND_SECONDS * 1000);
  const [seconds, setSeconds] = useState(ROUND_SECONDS);
  const [stage, setStage] = useState<Stage>("editing");
  const mounted = useRef(false);
  const locked = useRef(false);
  const submitting = useRef(false);
  const clip = useRef<Blob | null>(null);
  const uploaded = useRef<string | undefined>(undefined);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clip.current = null;
    };
  }, []);

  const canEdit = useCallback(() => {
    if (!mounted.current || locked.current) return false;
    if (Date.now() < deadline) return true;
    locked.current = true;
    onExpire();
    return false;
  }, [deadline, onExpire]);

  useEffect(() => {
    if (stage !== "editing") return;
    // A suspended mobile tab can miss many ticks. The deadline is authoritative
    // both when the page wakes up and on every attempt to enter or save a dart.
    const tick = () => {
      if (canEdit()) setSeconds(Math.ceil((deadline - Date.now()) / 1000));
    };
    const interval = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("pageshow", tick);
    };
  }, [stage, deadline, canEdit]);

  const record = useCallback(
    (score: number) => {
      if (!isDartScore(score) || !canEdit()) return;
      // Speech recognition can report several final results in one event.
      setScores((previous) =>
        previous.length < DART_COUNT ? [...previous, score] : previous,
      );
      setMultiplier(1);
    },
    [canEdit],
  );

  const undo = () => {
    if (!canEdit()) return;
    setScores((previous) => previous.slice(0, -1));
    setMultiplier(1);
  };

  const submit = async () => {
    if (submitting.current || !mounted.current || scores.length !== DART_COUNT)
      return;
    if (stage === "editing" && !canEdit()) return;

    // Freeze the attempt before the first await. Network time doesn't count
    // against the clock, and a retry must reuse the exact same evidence.
    locked.current = true;
    submitting.current = true;
    try {
      if (videoPath && !uploaded.current) {
        setStage("uploading");
        clip.current ??= await stopRecording();
        // An interrupted or empty capture is handled by the camera error screen.
        if (!mounted.current || !clip.current?.size) return;

        const { error } = await supabase.storage
          .from("throw-videos")
          .upload(videoPath, clip.current, {
            contentType: clip.current.type || "video/webm",
            upsert: true,
          });
        if (error) throw error;
        if (!mounted.current) return;
        uploaded.current = videoPath;
        clip.current = null;
      }

      setStage("saving");
      await onComplete([...scores], uploaded.current);
      if (mounted.current) setStage("saved");
    } catch {
      if (!mounted.current) return;
      submitting.current = false;
      setStage(videoPath && !uploaded.current ? "uploadFailed" : "saveFailed");
    }
  };

  return {
    scores,
    multiplier,
    setMultiplier,
    seconds,
    stage,
    record,
    undo,
    submit,
  };
}

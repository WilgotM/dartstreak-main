import { useCallback, useEffect, useRef, useState } from "react";
import { local } from "@/lib/preferences";

const cues = [
  "pour",
  "clink",
  "spill",
  "miss",
  "keg",
  "winner",
  "bell",
  "steal",
  "ice",
  "fuse",
] as const;
type Cue = (typeof cues)[number];

export default function useBarAudio() {
  const [music, setMusic] = useState(local.get("lastOrders.music") !== "off");
  const [effects, setEffects] = useState(local.get("lastOrders.effects") !== "off");
  const sounds = useRef(new Map<Cue, HTMLAudioElement>());

  useEffect(() => {
    local.set("lastOrders.music", music ? "on" : "off");
    if (!music) return;
    const track = new Audio("/last-orders/closing-time.mp3");
    track.volume = 0.35;
    track.loop = true;
    const play = () => {
      if (document.hidden) track.pause();
      else if (track.paused) void track.play().catch(() => {});
    };
    play();
    // Mobile browsers may require a fresh gesture after a tab switch.
    document.addEventListener("pointerdown", play);
    document.addEventListener("visibilitychange", play);
    return () => {
      document.removeEventListener("pointerdown", play);
      document.removeEventListener("visibilitychange", play);
      track.pause();
    };
  }, [music]);

  useEffect(() => {
    local.set("lastOrders.effects", effects ? "on" : "off");
    const cache = sounds.current;
    if (effects) {
      // Fetch short effects before the first physical dart arrives.
      for (const name of cues) {
        if (!cache.has(name)) cache.set(name, new Audio(`/last-orders/${name}.mp3`));
      }
    }
    return () => cache.forEach((audio) => audio.pause());
  }, [effects]);

  const cue = useCallback(
    (name: Cue, ml = 0) => {
      if (!effects || document.hidden) return;
      const audio = sounds.current.get(name);
      if (!audio) return;
      audio.currentTime = 0;
      if (name === "pour") {
        // Short taps for singles, a longer, lower pour for big hits.
        audio.preservesPitch = false;
        audio.playbackRate = 1.16 - Math.min(1, ml / 90) * 0.32;
      }
      audio.volume = 0.6;
      void audio.play().catch(() => {});
    },
    [effects],
  );

  return { music, effects, setMusic, setEffects, cue };
}

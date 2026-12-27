import { useEffect, useRef, useState } from "react";
import { local } from "@/lib/preferences";
import { afloat } from "./fleet";
import type { Strike } from "./game";

const cues = ["water", "clear", "friendly", "hit", "sunk", "victory", "ping"] as const;
type Cue = (typeof cues)[number];

export default function useFleetAudio(
  effect: Strike | null,
  visit: number,
  won: boolean,
  waiting: boolean,
) {
  const [music, setMusic] = useState(() => local.get("fleetHunter.music") !== "off");
  const [effects, setEffects] = useState(() => local.get("fleetHunter.effects") !== "off");
  const sounds = useRef(new Map<Cue, HTMLAudioElement>());
  const previous = useRef({ visit, waiting, won, effect });
  useEffect(() => {
    local.set("fleetHunter.music", music ? "on" : "off");
    if (!music) return;
    const sea = new Audio("/fleet-hunter/sonar.mp3");
    sea.loop = true;
    sea.volume = 0.21;
    const play = () => {
      if (document.hidden) sea.pause();
      else if (sea.paused) void sea.play().catch(() => {});
    };
    play();
    document.addEventListener("pointerdown", play);
    document.addEventListener("keydown", play);
    document.addEventListener("visibilitychange", play);
    return () => {
      document.removeEventListener("pointerdown", play);
      document.removeEventListener("keydown", play);
      document.removeEventListener("visibilitychange", play);
      sea.pause();
    };
  }, [music]);
  useEffect(() => {
    local.set("fleetHunter.effects", effects ? "on" : "off");
    const cache = sounds.current;
    if (effects) {
      for (const name of cues)
        if (!cache.has(name)) cache.set(name, new Audio(`/fleet-hunter/${name}.mp3`));
    }
    return () => cache.forEach((audio) => audio.pause());
  }, [effects]);
  useEffect(() => {
    const former = previous.current;
    previous.current = { effect, visit, waiting, won };
    if (!effects || document.hidden) return;
    const cue = (name: Cue) => {
      const audio = sounds.current.get(name);
      if (!audio) return;
      audio.currentTime = 0;
      audio.volume = 0.55;
      void audio.play().catch(() => {});
    };
    if (won && !former.won) cue("victory");
    else if (effect && effect !== former.effect)
      cue(
        !effect.ship
          ? "water"
          : effect.friendly
            ? "friendly"
            : afloat(effect.ship)
              ? "hit"
              : "sunk",
      );
    else if (!effect && waiting && (!former.waiting || former.effect)) cue("clear");
    else if (visit > former.visit) cue("ping");
  }, [effect, visit, won, waiting, effects]);
  return { music, setMusic, effects, setEffects };
}

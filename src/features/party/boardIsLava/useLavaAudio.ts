import { useCallback, useEffect, useRef, useState } from "react";
import { local } from "@/lib/preferences";
import type { Game, Hit } from "./game";

const effectCues = [
  "tap",
  "strike",
  "bonus",
  "bull",
  "splash",
  "collapse",
  "victory",
  "over",
] as const;
type Cue = (typeof effectCues)[number] | "caldera";
interface Sound {
  cue: Cue;
  gain?: number;
  rate?: number;
  pan?: number;
  delay?: number;
}

function mixer() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const controller = new AbortController();
  const buffers = new Map<Cue, Promise<AudioBuffer | null>>();
  function load(name: Cue) {
    const cached = buffers.get(name);
    if (cached) return cached;
    const data = fetch("/board-is-lava/" + name + ".mp3", { signal: controller.signal })
      .then((response) => response.arrayBuffer())
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch(() => null);
    buffers.set(name, data);
    return data;
  }
  function warm(playEffects: boolean, playAmbience: boolean) {
    if (playEffects) effectCues.forEach(load);
    if (playAmbience) void load("caldera");
  }
  function play({ cue, gain = 1, rate = 1, pan = 0, delay = 0 }: Sound) {
    const loop = cue === "caldera";
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    const stereo = ctx.createStereoPanner();
    const when = ctx.currentTime + delay;
    let stopped = false;
    source.onended = () => {
      source.disconnect();
      level.disconnect();
      stereo.disconnect();
    };
    void load(cue).then((buffer) => {
      if (
        !buffer ||
        stopped ||
        ctx.state === "closed" ||
        (!loop && (document.hidden || ctx.currentTime - when > 0.5))
      )
        return;
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.loop = loop;
      // Leave headroom for the impact, bonus and ambient loop playing together.
      const volume = gain * 0.78;
      if (loop) {
        level.gain.value = 0;
        level.gain.setTargetAtTime(volume, ctx.currentTime, 0.12);
      } else level.gain.value = volume;
      stereo.pan.value = Math.max(-1, Math.min(1, pan));
      source
        .connect(level)
        .connect(stereo)
        .connect(loop ? ctx.destination : master);
      source.start(Math.max(when, ctx.currentTime));
    });
    return () => {
      stopped = true;
      if (!source.buffer || ctx.state === "closed") return;
      level.gain.setTargetAtTime(0, ctx.currentTime, 0.023);
      source.stop(ctx.currentTime + 0.12);
    };
  }
  function dispose() {
    controller.abort();
    void ctx.close().catch(() => {});
  }
  return { ctx, master, warm, play, dispose };
}

export default function useLavaAudio() {
  const [effects, setEffects] = useState(() => local.get("lava.effects") !== "off");
  const [ambience, setAmbience] = useState(() => local.get("lava.ambience") !== "off");
  const bus = useRef<ReturnType<typeof mixer> | null>(null);

  // Called directly from a gesture, before a physical match can run without
  // any further keyboard or mouse activity.
  const enable = useCallback(() => {
    if (!window.AudioContext) return;
    try {
      if (!bus.current) bus.current = mixer();
      const { ctx } = bus.current;
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      return bus.current;
    } catch {
      /* The browser may deny an audio device. */
    }
  }, []);

  useEffect(() => {
    const visibility = () => {
      const ctx = bus.current?.ctx;
      if (!ctx) return;
      void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      bus.current?.dispose();
      bus.current = null;
    };
  }, []);
  useEffect(() => {
    local.set("lava.effects", effects ? "on" : "off");
    if (bus.current) {
      const { ctx, master } = bus.current;
      master.gain.setTargetAtTime(effects ? 1 : 0, ctx.currentTime, 0.012);
    }
  }, [effects]);
  useEffect(() => {
    local.set("lava.ambience", ambience ? "on" : "off");
  }, [ambience]);

  const prepare = () => {
    if (effects || ambience) enable()?.warm(effects, ambience);
  };
  const cue = useCallback(
    (sound: Sound) => {
      if (effects) return (bus.current ?? enable())?.play(sound);
    },
    [effects, enable],
  );
  const loop = useCallback(() => {
    if (ambience) return bus.current?.play({ cue: "caldera", gain: 0.14 });
  }, [ambience]);
  return {
    prepare,
    effects,
    ambience,
    cue,
    loop,
    setEffects: (on: boolean) => {
      if (on) enable()?.play({ cue: "tap" });
      setEffects(on);
    },
    setAmbience: (on: boolean) => {
      if (on) enable();
      setAmbience(on);
    },
  };
}

export type LavaAudio = ReturnType<typeof useLavaAudio>;

export function useMatchSounds(audio: LavaAudio, game: Game, hit: Hit | null, paused: boolean) {
  const { cue, loop } = audio;
  const previous = useRef({ round: 0, complete: false, hit: null as Hit | null });
  useEffect(() => {
    if (!paused && !game.complete) return loop();
  }, [loop, game.complete, paused]);

  useEffect(() => {
    const last = previous.current;
    previous.current = { round: game.round, complete: game.complete, hit };
    if (game.complete) {
      if (!last.complete)
        cue({ cue: game.players.length > 1 ? "victory" : "over", gain: 0.75 });
      return;
    }
    if (game.round > last.round && game.round <= 7)
      cue({ cue: "collapse", gain: 0.67, rate: 0.955 + Math.random() * 0.09 });
    if (!hit || last.hit === hit) return;
    const pan = hit.x * 0.68;
    if (!hit.points) {
      cue({ cue: "splash", pan, gain: 0.81, rate: 0.95 + Math.random() * 0.1 });
      return;
    }
    cue({ cue: "strike", pan, rate: 0.96 + Math.random() * 0.08, gain: 0.95 });
    if (hit.sector === 25) cue({ cue: "bull", gain: 0.85, delay: 0.13 });
    else if (hit.bonus || hit.near)
      cue({
        cue: "bonus",
        gain: 0.72,
        delay: 0.14,
        rate: hit.multiplier === 3 ? 1.24 : 1,
        pan,
      });
    else cue({ cue: "tap", gain: 0.56, delay: 0.13, rate: 1 + game.darts.length * 0.04 });
    if (hit.hatTrick) cue({ cue: "bonus", gain: 0.77, delay: 0.31, rate: 1.55 });
  }, [cue, game.round, game.complete, game.players.length, game.darts.length, hit]);
}

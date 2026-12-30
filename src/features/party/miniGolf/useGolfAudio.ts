import { useEffect, useRef, useState } from "react";
import { local } from "@/lib/preferences";
import type { Hole } from "./game";
import { clamp, type World } from "./courses";
import { miss, type Impact } from "./physics";
import type { Play } from "./session";

const tracks: Record<World, string> = {
  sky: "fairway",
  candy: "candy",
  desert: "desert",
  neon: "midnight",
};

type Cue = Hole["world"] | Impact["kind"] | "putt" | "miss" | "ace" | "round" | "turn";
function sound(ctx: AudioContext, kind: Cue, x = 0, strength = 0) {
  const now = ctx.currentTime;
  const pan = ctx.createStereoPanner();
  pan.pan.value = clamp(x, -0.75, 0.75);
  pan.connect(ctx.destination);
  let live = 0;
  function tone(
    start: number,
    end: number,
    volume: number,
    duration: number,
    offset = 0,
    wave: OscillatorType = "sine",
  ) {
    const when = now + offset;
    const source = ctx.createOscillator(),
      gain = ctx.createGain();
    source.type = wave;
    source.frequency.setValueAtTime(start, when);
    source.frequency.exponentialRampToValueAtTime(end, when + duration);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(gain);
    gain.connect(pan);
    live++;
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (!--live) pan.disconnect();
    };
    source.start(when);
    source.stop(when + duration + 0.01);
  }
  switch (kind) {
    case "sky":
    case "candy":
    case "desert":
    case "jurassic":
    case "carnival":
    case "toybox":
    case "pirate":
    case "neon": {
      const arrival = {
        sky: [392, 494, 587, 880],
        candy: [622, 784, 932, 1175, 1245],
        desert: [294, 440, 523, 659, 587],
        jurassic: [196, 294, 392, 494, 587],
        carnival: [349, 440, 523, 659, 698],
        toybox: [523, 659, 784, 1047],
        pirate: [294, 440, 523, 659, 587],
        neon: [330, 494, 740, 988],
      };
      arrival[kind].forEach((f, i) => {
        tone(f, f, 0.076, 0.62, i * 0.085);
        tone(f * 2, f * 2, 0.016, 0.32, i * 0.085);
      });
      break;
    }
    case "putt":
      tone(1210, 350, 0.13 + strength * 0.06, 0.085, 0, "triangle");
      tone(250, 142, 0.17, 0.12);
      tone(2950, 1550, 0.06, 0.035);
      break;
    case "miss":
      tone(210, 92, 0.09, 0.26, 0, "triangle");
      break;
    case "rock":
    case "rail":
      tone(kind === "rock" ? 428 : 278, 104, 0.09, 0.105, 0, "triangle");
      tone(990, 610, 0.055, 0.06);
      break;
    case "bumper":
      tone(310, 1030, 0.13, 0.21, 0, "triangle");
      tone(1280, 890, 0.09, 0.17, 0.03);
      break;
    case "bell":
      tone(175, 56, 0.19, 0.19);
      tone(988, 986, 0.092, 0.85, 0.36);
      tone(2028, 2019, 0.032, 0.45, 0.36);
      break;
    case "sling":
      tone(191, 1380, 0.15, 0.23, 0, "triangle");
      break;
    case "train":
      for (const f of [415, 523]) tone(f, f * 1.04, 0.055, 0.62, 0, "triangle");
      for (let i = 0; i < 8; i++) tone(160, 55, 0.07, 0.12, i * 0.19);
      break;
    case "domino":
      for (let i = 0; i < 12; i++)
        tone(750 + i * 25, 235, 0.065, 0.09, i * 0.078, "triangle");
      tone(112, 435, 0.11, 0.32, 1);
      break;
    case "cannon":
      tone(175, 33, 0.36, 0.8);
      tone(88, 27, 0.12, 0.55, 0.04, "triangle");
      tone(910, 96, 0.06, 0.11, 0, "sawtooth");
      break;
    case "belt":
      tone(170, 465, 0.075, 0.39, 0, "triangle");
      break;
    case "spinner":
    case "vortex":
      for (let i = 0; i < 5; i++)
        tone(422 + i * 127, 502 + i * 116, 0.063, 0.13, i * 0.045);
      break;
    case "sand":
      tone(95, 58, 0.045, 0.36, 0, "sawtooth");
      break;
    case "skip":
      tone(710, 294, 0.1, 0.23);
      tone(950, 520, 0.06, 0.21, 0.08);
      break;
    case "turn":
      tone(640, 640, 0.046, 0.16);
      tone(960, 960, 0.043, 0.18, 0.075);
      break;
    case "cup":
    case "ace":
    case "round": {
      if (kind !== "round") {
        tone(347, 114, 0.18, 0.17);
        tone(281, 159, 0.14, 0.12, 0.08);
      }
      const chimes =
        kind === "round"
          ? [440, 659, 880, 1109, 1318, 1760]
          : kind === "ace"
            ? [587, 740, 880, 1175, 1760]
            : [659, 988, 1318];
      chimes.forEach((f, i) => {
        tone(f, f, 0.115, 0.56, 0.11 + i * 0.09);
        tone(f * 2, f * 2, 0.021, 0.38, 0.11 + i * 0.09);
      });
    }
  }
}

export default function useGolfAudio(
  play: Play | null,
  speed: number,
  strokes: number,
  world: Hole["world"],
  complete: boolean,
  turn: string,
  threeD = false,
) {
  const [music, setMusic] = useState(() => local.get("miniGolf.music") !== "off");
  const [effects, setEffects] = useState(() => local.get("miniGolf.effects") !== "off");
  const context = useRef<AudioContext | null>(null);
  const former = useRef(turn);
  const previousWorld = useRef(world);
  const current = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    local.set("miniGolf.music", music ? "on" : "off");
    return () => {
      current.current?.pause();
      current.current = null;
    };
  }, [music]);

  useEffect(() => {
    if (!music) return;
    const outgoing = current.current;
    const audio = new Audio(
      threeD ||
        world === "pirate" ||
        world === "jurassic" ||
        world === "toybox" ||
        world === "carnival"
        ? `/mini-golf-3d/${world}.mp3`
        : `/mini-golf/${tracks[world]}.mp3`,
    );
    current.current = audio;
    audio.loop = true;
    audio.volume = outgoing ? 0 : 0.24;
    let frame = 0;
    if (outgoing) {
      const initial = outgoing.volume;
      const began = performance.now();
      const fade = () => {
        const progress = Math.min(1, (performance.now() - began) / 850);
        outgoing.volume = initial * (1 - progress);
        audio.volume = 0.24 * progress;
        if (progress < 1) frame = requestAnimationFrame(fade);
        else outgoing.pause();
      };
      frame = requestAnimationFrame(fade);
    }
    const start = () => {
      if (document.hidden) {
        outgoing?.pause();
        audio.pause();
      } else if (audio.paused) void audio.play().catch(() => {});
    };
    start();
    document.addEventListener("pointerdown", start);
    document.addEventListener("keydown", start);
    document.addEventListener("visibilitychange", start);
    return () => {
      document.removeEventListener("pointerdown", start);
      document.removeEventListener("keydown", start);
      document.removeEventListener("visibilitychange", start);
      cancelAnimationFrame(frame);
      outgoing?.pause();
      // Keep the current track for the next world's crossfade.
    };
  }, [music, world, threeD]);

  useEffect(() => {
    local.set("miniGolf.effects", effects ? "on" : "off");
    if (!effects || !window.AudioContext) return;
    const ctx = new AudioContext();
    context.current = ctx;
    const resume = () => {
      if (!document.hidden && ctx.state === "suspended") void ctx.resume().catch(() => {});
    };
    resume();
    document.addEventListener("pointerdown", resume);
    document.addEventListener("keydown", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      context.current = null;
      document.removeEventListener("pointerdown", resume);
      document.removeEventListener("keydown", resume);
      document.removeEventListener("visibilitychange", resume);
      void ctx.close().catch(() => {});
    };
  }, [effects]);

  useEffect(() => {
    const ctx = context.current;
    const changed = previousWorld.current !== world;
    previousWorld.current = world;
    if (ctx && !document.hidden) {
      if (changed && ctx.state === "running") sound(ctx, world);
      else if (complete) sound(ctx, "round");
      else if (turn !== former.current) sound(ctx, "turn");
    }
    former.current = turn;
  }, [turn, complete, world]);

  useEffect(() => {
    if (!play) return;
    const { stroke, flight } = play;
    const cue = (kind: Cue, x = 0) => {
      const ctx = context.current;
      if (ctx && ctx.state === "running" && !document.hidden)
        sound(ctx, kind, x, stroke.power);
    };
    cue(stroke.label === miss.label ? "miss" : "putt");
    const timers = flight.impacts.map((event) =>
      window.setTimeout(() => {
        cue(
          event.kind === "cup" && strokes === 1 ? "ace" : event.kind,
          (event.x - flight.frames[0].x) / 780,
        );
      }, event.at / speed),
    );
    return () => timers.forEach(clearTimeout);
  }, [play, speed, strokes]);
  return { music, setMusic, effects, setEffects };
}

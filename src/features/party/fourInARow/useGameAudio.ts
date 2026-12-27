import { useEffect, useRef, useState } from "react";
import { local } from "@/lib/preferences";
import { columns, dropTime, type Game } from "./game";

// Each click has a short high attack and a lower resonance from the frame.
function sound(ctx: AudioContext, cell: number, won: boolean, miss: boolean) {
  const now = ctx.currentTime;
  const pan = ctx.createStereoPanner();
  pan.pan.value = cell < 0 ? 0 : ((cell % columns) - 3) * 0.19;
  pan.connect(ctx.destination);
  let live = 0;
  function tone(start: number, end: number, volume: number, duration: number, offset = 0) {
    const source = ctx.createOscillator();
    const env = ctx.createGain();
    const when = now + offset;
    source.type = start === end ? "sine" : "triangle";
    source.frequency.setValueAtTime(start, when);
    source.frequency.exponentialRampToValueAtTime(end, when + duration);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(volume, when + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(env).connect(pan);
    live++;
    source.onended = () => {
      source.disconnect();
      env.disconnect();
      if (!--live) pan.disconnect();
    };
    source.start(when);
    source.stop(when + duration + 0.01);
  }
  if (cell < 0) {
    tone(327, 76, 0.2, 0.085);
    tone(miss ? 137 : 1140, 115, 0.085, miss ? 0.24 : 0.066);
    return;
  }
  const impact = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ? 0
    : dropTime(cell) * 0.00077;
  if (impact) tone(1040, 356, 0.042, impact);
  for (const [delay, level] of [
    [0, 1],
    [0.064, 0.36],
    [0.102, 0.14],
  ]) {
    tone(1218, 820, 0.16 * level, 0.05, impact + delay);
    tone(473, 247, 0.18 * level, 0.11, impact + delay);
  }
  if (won) {
    [554.37, 830.61, 1108.73, 1396.91].forEach((frequency, i) => {
      tone(frequency, frequency, 0.11, 0.68, impact + 0.17 + i * 0.12);
      tone(frequency * 2, frequency * 2, 0.022, 0.28, impact + 0.17 + i * 0.12);
    });
  }
}

export default function useGameAudio(game: Game) {
  const [effects, setEffects] = useState(() => local.get("fourInARow.effects") !== "off");
  const [music, setMusic] = useState(() => local.get("fourInARow.music") === "on");
  const context = useRef<AudioContext | null>(null);
  const last = useRef(game);

  useEffect(() => {
    local.set("fourInARow.effects", effects ? "on" : "off");
    if (!effects || !window.AudioContext) return;
    const ctx = new AudioContext();
    context.current = ctx;
    const wake = () => {
      if (!document.hidden && ctx.state === "suspended") void ctx.resume().catch(() => {});
    };
    wake();
    document.addEventListener("pointerdown", wake);
    document.addEventListener("keydown", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      document.removeEventListener("pointerdown", wake);
      document.removeEventListener("keydown", wake);
      document.removeEventListener("visibilitychange", wake);
      context.current = null;
      void ctx.close().catch(() => {});
    };
  }, [effects]);

  useEffect(() => {
    const before = last.current;
    last.current = game;
    const ctx = context.current;
    if (!ctx || document.hidden || before === game) return;
    const added = game.board.findIndex((side, i) => side !== null && side !== before.board[i]);
    if (added >= 0 || game.darts.length > before.darts.length)
      sound(ctx, added, !!game.result?.length, game.darts.at(-1)?.score === 0);
  }, [game]);

  useEffect(() => {
    local.set("fourInARow.music", music ? "on" : "off");
    if (!music) return;
    const audio = new Audio("/four-in-a-row/night-shift.mp3");
    audio.loop = true;
    audio.volume = 0.26;
    const update = () => {
      if (document.hidden) audio.pause();
      else if (audio.paused) void audio.play().catch(() => {});
    };
    update();
    document.addEventListener("visibilitychange", update);
    document.addEventListener("pointerdown", update);
    document.addEventListener("keydown", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      document.removeEventListener("pointerdown", update);
      document.removeEventListener("keydown", update);
      audio.pause();
    };
  }, [music]);

  return { effects, setEffects, music, setMusic };
}

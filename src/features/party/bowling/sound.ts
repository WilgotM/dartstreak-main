import { useEffect, useRef, useState } from "react";
import { local } from "@/lib/preferences";
import { clamp, deck, release } from "./lane";
import type { Contact } from "./physics";
import { timing, type Play } from "./session";

const effects = [
  "roll",
  "drop",
  "impact",
  "pin0",
  "pin1",
  "pin2",
  "rail",
  "tap",
  "miss",
  "cheer",
] as const;
type Cue = (typeof effects)[number];
const key = "dartstreak.bowling.sound";

// Keep the strongest impulse from each short burst of the same material.
// A deck thump must never silence the two pins that collide just after it.
export function contactCues(contacts: Contact[], reduced: boolean) {
  const hits: Contact[] = [];
  const previous = new Map<Contact["kind"], number>();
  for (const hit of contacts) {
    const index = previous.get(hit.kind);
    const gap = reduced ? 92 : hit.kind === "pin" ? 12 : 28;
    if (index !== undefined && hit.at - hits[index].at < gap) {
      if (hit.force > hits[index].force) hits[index] = hit;
    } else {
      previous.set(hit.kind, hits.length);
      hits.push(hit);
    }
  }
  let firstBall = true;
  return hits.sort((a, b) => a.at - b.at).map(({ kind, x, at, force }, i) => {
    const cue: Cue = kind === "pin"
      ? force < 1.65 ? "pin0" : force < 4.5 ? "pin1" : "pin2"
      : kind === "ball" ? "impact" : kind === "floor" ? "drop" : "rail";
    const volume = kind === "pin" ? 0.9 : kind === "ball" ? (firstBall ? 0.78 : 0.37)
      : kind === "floor" ? 0.19 : 0.3;
    if (kind === "ball") firstBall = false;
    const gain = volume * clamp(Math.sqrt(force / 6), 0.2, 1.1) * (reduced ? 0.58 : 1);
    // Small material variations, repeatable at the same spot in a replay.
    const rate = 1 + 0.053 * Math.sin(x * 13 + i * 2.4 + force);
    return { cue, at, gain, pan: x * 1.14, rate };
  });
}

class AlleySound {
  private ctx?: AudioContext;
  private buffers = new Map<string, AudioBuffer>();
  private voices = new Set<AudioBufferSourceNode>();
  private master?: GainNode;

  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.master = ctx.createGain();
      this.master.gain.value = 0.78;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 9;
      compressor.ratio.value = 5;
      this.master.connect(compressor).connect(ctx.destination);
      for (const name of effects) {
        void fetch("/bowling/" + name + ".mp3")
          .then((r) => r.arrayBuffer())
          .then((buf) => ctx.decodeAudioData(buf))
          .then((buffer) => {
            if (ctx === this.ctx) this.buffers.set(name, buffer);
          })
          .catch(() => {}); // A missing sound must never block a turn.
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }
  play(cue: Cue, delay = 0, gain = 0.4, pan = 0, rate = 1, span = 0) {
    const buffer = this.buffers.get(cue),
      ctx = this.ctx;
    if (!ctx || !buffer || ctx.state !== "running") return;
    const source = ctx.createBufferSource(),
      volume = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    const at = ctx.currentTime + delay;
    source.buffer = buffer;
    source.playbackRate.value = rate;
    volume.gain.value = gain;
    stereo.pan.value = clamp(pan, -1, 1);
    source.connect(volume).connect(stereo).connect(this.master);
    this.voices.add(source);
    source.onended = () => this.voices.delete(source);
    source.start(at);
    if (span) {
      source.loop = true;
      stereo.pan.setValueAtTime(0, at);
      stereo.pan.linearRampToValueAtTime(clamp(pan, -1, 1), at + span);
      volume.gain.setValueAtTime(gain, at + span * 0.85);
      volume.gain.linearRampToValueAtTime(0, at + span);
      source.stop(at + span);
    }
  }
  roll(clip: Play, reduced: boolean) {
    const { flight, roll, replay } = clip;
    const { line, contacts, approach } = flight;
    const { speed, reveal } = timing(clip, reduced);
    const pace = replay ? 0.83 : 1;
    const sec = (ms: number) => ms / speed / 1000;
    if (line.miss) {
      this.play("miss");
      return;
    }
    this.play("drop", 0, 0.44, 0, pace);
    if (!reduced)
      this.play(
        "roll",
        0.012,
        0.22 + line.power * 0.16,
        line.entry,
        0.74 * pace + line.power * 0.36,
        sec(approach + 107),
      );
    if (line.gutter || line.rail) {
      const distance = line.gutter
        ? Math.abs(line.entry) + 0.2
        : Math.abs(line.slope) * (release - 0.146);
      const edge = line.gutter ? 0.54 : 0.425;
      const fraction = ((edge / distance) * (release - 0.146)) / (release - deck);
      this.play(
        "rail",
        sec(approach * fraction),
        0.48,
        Math.sign(line.rail ? line.slope : line.entry) * 0.68,
        pace,
      );
    }
    for (const hit of contactCues(contacts, reduced))
      this.play(hit.cue, sec(hit.at), hit.gain, hit.pan, pace * hit.rate);
    if (!roll.after)
      this.play(
        "cheer",
        reveal / 1000,
        roll.mark === "X" ? 0.54 : 0.32,
        0,
        roll.mark === "X" ? 1 : 1.13,
      );
    else if (!roll.fallen) this.play("miss", reveal / 1000, 0.28);
  }
  stop() {
    this.voices.forEach((voice) => voice.stop());
    this.voices.clear();
  }
  close() {
    this.stop();
    this.buffers.clear();
    void this.ctx?.close().catch(() => {});
    this.ctx = undefined;
  }
}

export function useAlleySound() {
  const [enabled, setEnabled] = useState(() => local.get(key) !== "off");
  const [audio] = useState(() => new AlleySound());
  useEffect(() => () => audio.close(), [audio]);
  useEffect(() => {
    if (!enabled) return;
    const unlock = () => audio.unlock();
    const stop = () => {
      if (document.hidden) audio.stop();
    };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      document.removeEventListener("visibilitychange", stop);
      audio.stop();
    };
  }, [enabled, audio]);
  return {
    audio,
    enabled,
    toggle() {
      if (!enabled) {
        audio.unlock();
        audio.play("tap");
      }
      setEnabled(!enabled);
      local.set(key, enabled ? "off" : null);
    },
  };
}

export type Sound = ReturnType<typeof useAlleySound>;
export function useCues(sound: Sound, play: Play | null, reduced: boolean, complete: boolean) {
  const { audio, enabled } = sound;
  const seen = useRef<Play | null>(null);
  const finished = useRef(false);
  useEffect(() => {
    if (enabled && play && play !== seen.current && !document.hidden) audio.roll(play, reduced);
    if (enabled && complete && !finished.current && !document.hidden)
      audio.play("cheer", 0, 0.49, 0, 0.91);
    finished.current = complete;
    seen.current = play;
  }, [play, enabled, audio, reduced, complete]);
  useEffect(() => () => audio.stop(), [audio]);
}

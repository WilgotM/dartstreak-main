import { useEffect, useState } from "react";
import { local } from "@/lib/preferences";
import { timing, type Play } from "./session";
import { clamp } from "./physics";

const soundKey = "dartstreak.curling.sound";

class RinkSound {
  private ctx?: AudioContext;
  private snow?: AudioBuffer;
  private active = new Set<AudioScheduledSourceNode>();

  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const rate = this.ctx.sampleRate;
      this.snow = this.ctx.createBuffer(1, rate, rate);
      const data = this.snow.getChannelData(0);
      // A soft granular scrape with a few louder pebbles.
      let smooth = 0;
      for (let i = 0; i < rate; i++) {
        smooth += 0.22 * (Math.random() * 2 - 1 - smooth);
        data[i] = smooth * (0.56 + 0.18 * Math.sin(i / 340)) + (Math.random() < 0.004 ? 0.36 : 0);
      }
    }
    void this.ctx.resume().catch(() => {});
  }

  private voice(source: AudioScheduledSourceNode, gain: number, when: number, length: number, pan: number) {
    const ctx = this.ctx;
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(gain, when);
    volume.gain.exponentialRampToValueAtTime(0.0001, when + length);
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = clamp(pan, -1, 1);
    source.connect(volume).connect(stereo).connect(ctx.destination);
    this.active.add(source);
    source.onended = () => this.active.delete(source);
    source.start(when);
    source.stop(when + length);
    return volume;
  }

  tap(hz = 754, delay = 0, power = 0.062, pan = 0, length = 0.13) {
    if (!this.ctx) return;
    const voice = this.ctx.createOscillator();
    const at = this.ctx.currentTime + delay;
    voice.frequency.setValueAtTime(hz, at);
    voice.frequency.exponentialRampToValueAtTime(hz * 0.73, at + length);
    this.voice(voice, power, at, length, pan);
  }

  delivery(play: Play, reduced: boolean) {
    if (!this.ctx || !this.snow) return;
    const { flight } = play;
    const { reveal, speed, windup } = timing(play, reduced);
    if (!flight.duration) return this.tap(142, 0, 0.09, 0, 0.37);
    if (!reduced) {
      const hiss = this.ctx.createBufferSource();
      hiss.buffer = this.snow;
      hiss.loop = true;
      const at = this.ctx.currentTime + windup / 1000;
      const seconds = (reveal - windup) / 1000;
      hiss.playbackRate.setValueAtTime(1.23 * speed, at);
      hiss.playbackRate.linearRampToValueAtTime(0.42, at + seconds);
      const volume = this.voice(hiss, 0.31, at, seconds, 0);
      volume.gain.cancelScheduledValues(at);
      volume.gain.setValueAtTime(0.32, at);
      volume.gain.linearRampToValueAtTime(0, at + seconds);
      let last = -Infinity;
      for (const hit of flight.hits) {
        if (hit.time - last < 0.025) continue;
        last = hit.time;
        const gain = Math.min(0.21, 0.056 * hit.speed);
        const delay = windup / 1000 + hit.time / speed;
        this.tap(hit.out ? 136 : 514, delay, gain, hit.x * 0.4, 0.14);
        this.tap(hit.out ? 323 : 1610, delay, gain * 0.55, hit.x * 0.4, 0.054);
      }
    }
    if (!flight.delivered) this.tap(127, reveal / 1000, 0.07, 0, 0.29);
    else if (Math.hypot(flight.delivered.x, flight.delivered.z) < 0.29)
      this.tap(1462, reveal / 1000, 0.067, 0, 0.48);
  }

  stop() {
    for (const source of this.active) source.stop();
    this.active.clear();
  }

  dispose() {
    this.stop();
    void this.ctx?.close().catch(() => {});
    this.ctx = undefined;
    this.snow = undefined;
  }
}

export function useRinkSound() {
  const [enabled, setEnabled] = useState(() => local.get(soundKey) !== "off");
  const [audio] = useState(() => new RinkSound());
  useEffect(() => () => audio.dispose(), [audio]);
  useEffect(() => {
    const hide = () => { if (document.hidden) audio.stop(); };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [audio]);
  return {
    enabled, audio,
    toggle() {
      if (!enabled) {
        audio.unlock();
        audio.tap();
      } else audio.stop();
      local.set(soundKey, enabled ? "off" : "on");
      setEnabled(!enabled);
    },
  };
}

export type Sound = ReturnType<typeof useRinkSound>;

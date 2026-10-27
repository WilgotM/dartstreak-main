import { useCallback, useEffect, useRef } from "react";

// Synthesized locally: no microphone, audio downloads or third-party service.
export default function useDartsAudio(enabled: boolean) {
  const context = useRef<AudioContext | null>(null);
  const crowd = useRef<GainNode | null>(null);
  const clips = useRef(new Map<string, AudioBuffer>());
  const voice = useRef<AudioBufferSourceNode | null>(null);
  const audible = useRef(enabled);
  useEffect(() => { audible.current = enabled; }, [enabled]);
  const enable = useCallback(() => {
    try {
      const audio = context.current ?? new AudioContext();
      context.current = audio;
      void audio.resume().catch(() => undefined);
      if (crowd.current) return;
      const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
      const samples = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < samples.length; i++) { last = (last + (Math.random() * 2 - 1) * 0.02) / 1.02; samples[i] = last; }
      const source = audio.createBufferSource(); source.buffer = buffer; source.loop = true;
      const filter = audio.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 650;
      const gain = audio.createGain(); gain.gain.value = 0.12;
      source.connect(filter).connect(gain).connect(audio.destination); source.start();
      crowd.current = gain;
    } catch { /* Sound is optional when the browser has no Web Audio support. */ }
  }, []);
  useEffect(() => {
    if (context.current) {
      if (enabled) { enable(); } else void context.current.suspend().catch(() => undefined);
    }
  }, [enable, enabled]);
  useEffect(() => {
    if (enabled) return;
    try { voice.current?.stop(); } catch { /* Already stopped. */ }
    voice.current = null;
  }, [enabled]);
  useEffect(() => () => { void context.current?.close().catch(() => undefined); }, []);
  const hit = useCallback(() => {
    const audio = context.current;
    if (!enabled || !audio || audio.state !== "running") return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator(); oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(240, now); oscillator.frequency.exponentialRampToValueAtTime(65, now + 0.08);
    const gain = audio.createGain(); gain.gain.setValueAtTime(0.4, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    oscillator.connect(gain).connect(audio.destination); oscillator.start(now); oscillator.stop(now + 0.11);
  }, [enabled]);
  const cheer = useCallback(() => {
    const audio = context.current;
    if (!enabled || !audio || !crowd.current || audio.state !== "running") return;
    const now = audio.currentTime;
    crowd.current.gain.cancelScheduledValues(now);
    crowd.current.gain.setValueAtTime(0.12, now);
    crowd.current.gain.linearRampToValueAtTime(0.65, now + 0.35);
    crowd.current.gain.exponentialRampToValueAtTime(0.12, now + 2.5);
  }, [enabled]);
  // Plays bundled voice clips through the same context so a Start gesture also
  // unlocks caller audio. A small LRU cache keeps decoded scores in memory.
  const playClip = useCallback(async (url: string) => {
    const audio = context.current;
    if (!audible.current || !audio) return;
    try {
      if (audio.state === "suspended") await audio.resume().catch(() => undefined);
      if (!audible.current || audio.state !== "running") return;
      let buffer = clips.current.get(url);
      if (!buffer) {
        const response = await fetch(url);
        if (!response.ok) return;
        buffer = await audio.decodeAudioData(await response.arrayBuffer());
        if (clips.current.size >= 24) clips.current.delete(clips.current.keys().next().value as string);
        clips.current.set(url, buffer);
      }
      if (!audible.current || context.current !== audio || audio.state !== "running") return;
      try { voice.current?.stop(); } catch { /* Already stopped. */ }
      const source = audio.createBufferSource(); source.buffer = buffer;
      const gain = audio.createGain(); gain.gain.value = 0.9;
      source.connect(gain).connect(audio.destination);
      source.onended = () => { if (voice.current === source) voice.current = null; };
      voice.current = source; source.start();
    } catch { /* Caller audio is optional. */ }
  }, []);
  return { enable, hit, cheer, playClip };
}

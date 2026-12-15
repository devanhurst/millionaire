import { watch } from "vue";
import type { SfxAction } from "@/types";
import { SOUND_CUES } from "./soundCues";
import { volume } from "./volume";

function cueUrl(cue: string): string | null {
  const file = SOUND_CUES[cue];
  return file ? `${import.meta.env.BASE_URL}${file}` : null;
}

// Mirrors the NodeCG sound graphic: a sting plays over everything, `play`
// replaces everything, a bed loops and is remembered so `resume-bed` can bring
// it back after a lifeline.
export function createSoundPlayer(onBlockedChange: (blocked: boolean) => void) {
  const playing = new Set<HTMLAudioElement>();
  const blocked = new Set<HTMLAudioElement>();
  const leaving = new Set<HTMLAudioElement>();
  // Warmed-up elements waiting for their cue. Reusing one skips the fetch and
  // decode a fresh `new Audio()` would pay after `play()`, which is most of
  // the silence between one sound and the next.
  const idle = new Map<string, HTMLAudioElement[]>();
  let lastBed: string | null = null;
  let disposed = false;

  function warm(url: string): HTMLAudioElement {
    const audio = new Audio();
    audio.preload = "auto";
    audio.src = url;
    return audio;
  }

  // Warms `cues` and lets go of warmed elements for anything else, so only
  // what the show could play next is held in memory. A cue played without
  // being prepared still works; it just pays the load.
  function prepare(cues: string[]) {
    if (disposed) return;
    const wanted = new Set<string>();
    for (const cue of cues) {
      const url = cueUrl(cue);
      if (url) wanted.add(url);
    }
    for (const url of wanted) {
      if (!idle.get(url)?.length && ![...playing].some((audio) => audio.dataset.url === url)) {
        idle.set(url, [warm(url)]);
      }
    }
    for (const [url, list] of idle) {
      if (wanted.has(url)) continue;
      for (const audio of list) {
        audio.removeAttribute("src");
        audio.load();
      }
      idle.delete(url);
    }
  }

  function release(audio: HTMLAudioElement) {
    audio.onended = null;
    audio.pause();
    playing.delete(audio);
    leaving.delete(audio);
    if (blocked.delete(audio) && !blocked.size) onBlockedChange(false);
    if (disposed) {
      audio.removeAttribute("src");
      audio.load();
      return;
    }
    audio.loop = false;
    audio.currentTime = 0;
    const url = audio.dataset.url!;
    const list = idle.get(url) ?? [];
    list.push(audio);
    idle.set(url, list);
  }

  // Starts a cue and resolves once it is audibly playing (or has been blocked).
  function start(cue: string, loop: boolean): Promise<void> {
    const url = cueUrl(cue);
    if (!url) {
      console.warn(`Unknown sound cue: ${cue}`);
      return Promise.resolve();
    }
    const audio = idle.get(url)?.pop() ?? warm(url);
    audio.dataset.url = url;
    audio.loop = loop;
    audio.volume = volume.value;
    audio.currentTime = 0;
    playing.add(audio);
    audio.onended = () => release(audio);
    return audio.play().catch((error: DOMException) => {
      if (error.name !== "NotAllowedError" || !playing.has(audio)) return;
      blocked.add(audio);
      onBlockedChange(true);
    });
  }

  // Live volume changes apply to anything already playing, except mid-fade.
  const stopWatchingVolume = watch(volume, (value) => {
    if (fadeTimer) return;
    for (const audio of playing) audio.volume = value;
  });

  let fadeTimer: ReturnType<typeof setInterval> | null = null;

  function cancelFade() {
    if (fadeTimer) clearInterval(fadeTimer);
    fadeTimer = null;
  }

  // Ramps `fading` down to silence over `ms`, then releases them.
  function ramp(fading: HTMLAudioElement[], ms: number, step: number, done: () => void) {
    const from = fading.map((audio) => audio.volume);
    const startedAt = performance.now();
    const timer = setInterval(() => {
      const left = Math.max(0, 1 - (performance.now() - startedAt) / ms);
      fading.forEach((audio, i) => (audio.volume = from[i] * left));
      if (left > 0) return;
      clearInterval(timer);
      for (const audio of fading) release(audio);
      done();
    }, step);
    return timer;
  }

  // Ramps everything playing down to silence, then stops it. A sound started
  // during the fade isn't part of it.
  function fadeAll(ms: number) {
    cancelFade();
    fadeTimer = ramp([...playing], ms, 50, cancelFade);
    lastBed = null;
  }

  function stopAll() {
    cancelFade();
    for (const audio of [...playing, ...leaving]) release(audio);
  }

  // Replaces everything playing with a new cue without a gap: the new sound
  // starts first, and the old ones fade out over a few milliseconds only once
  // it is audible, so the two overlap instead of leaving silence between them.
  const HANDOFF_MS = 40;
  function replace(cue: string, loop: boolean) {
    cancelFade();
    const old = [...playing];
    for (const audio of old) {
      playing.delete(audio);
      leaving.add(audio);
    }
    const started = start(cue, loop);
    void started.then(() => {
      const still = old.filter((audio) => leaving.has(audio));
      if (still.length) ramp(still, HANDOFF_MS, 5, () => {});
    });
  }

  function handle(sfx: SfxAction) {
    switch (sfx.action) {
      case "sting":
        void start(sfx.cue, false);
        return;
      case "play":
        replace(sfx.cue, false);
        return;
      case "bed":
        replace(sfx.cue, true);
        lastBed = sfx.cue;
        return;
      case "resume-bed":
        if (sfx.cue) replace(sfx.cue, false);
        if (lastBed) void start(lastBed, true);
        return;
      case "stop":
        stopAll();
        return;
      case "seek": {
        const url = cueUrl(sfx.cue);
        for (const audio of playing) {
          if (audio.dataset.url === url && audio.currentTime < sfx.to) audio.currentTime = sfx.to;
        }
        return;
      }
      case "fade":
        fadeAll(sfx.ms ?? 3000);
        return;
    }
  }

  function unblock() {
    for (const audio of blocked) void audio.play();
    blocked.clear();
    onBlockedChange(false);
  }

  function dispose() {
    stopWatchingVolume();
    disposed = true;
    stopAll();
    for (const list of idle.values()) {
      for (const audio of list) {
        audio.removeAttribute("src");
        audio.load();
      }
    }
    idle.clear();
  }

  return { handle, prepare, unblock, dispose };
}

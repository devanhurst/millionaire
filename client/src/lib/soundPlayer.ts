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
  const preloaded: HTMLAudioElement[] = [];
  let lastBed: string | null = null;

  for (const url of new Set(Object.keys(SOUND_CUES).map(cueUrl))) {
    if (!url) continue;
    const audio = new Audio();
    audio.preload = "auto";
    audio.src = url;
    preloaded.push(audio);
  }

  function start(cue: string, loop: boolean) {
    const url = cueUrl(cue);
    if (!url) {
      console.warn(`Unknown sound cue: ${cue}`);
      return;
    }
    const audio = new Audio(url);
    audio.loop = loop;
    audio.volume = volume.value;
    playing.add(audio);
    audio.addEventListener("ended", () => playing.delete(audio));
    audio.play().catch((error: DOMException) => {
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

  // Ramps everything playing down to silence, then stops it. A sound started
  // during the fade isn't part of it.
  function fadeAll(ms: number) {
    cancelFade();
    const fading = [...playing].map((audio) => ({ audio, from: audio.volume }));
    const startedAt = performance.now();
    fadeTimer = setInterval(() => {
      const left = Math.max(0, 1 - (performance.now() - startedAt) / ms);
      for (const { audio, from } of fading) audio.volume = from * left;
      if (left > 0) return;
      cancelFade();
      for (const { audio } of fading) stop(audio);
    }, 50);
    lastBed = null;
  }

  function stop(audio: HTMLAudioElement) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    playing.delete(audio);
    if (blocked.delete(audio) && !blocked.size) onBlockedChange(false);
  }

  function stopAll() {
    cancelFade();
    for (const audio of playing) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    playing.clear();
    if (blocked.size) {
      blocked.clear();
      onBlockedChange(false);
    }
  }

  function handle(sfx: SfxAction) {
    switch (sfx.action) {
      case "sting":
        start(sfx.cue, false);
        return;
      case "play":
        stopAll();
        start(sfx.cue, false);
        return;
      case "bed":
        stopAll();
        start(sfx.cue, true);
        lastBed = sfx.cue;
        return;
      case "resume-bed":
        if (sfx.cue) {
          stopAll();
          start(sfx.cue, false);
        }
        if (lastBed) start(lastBed, true);
        return;
      case "stop":
        stopAll();
        return;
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
    stopAll();
    preloaded.length = 0;
  }

  return { handle, unblock, dispose };
}

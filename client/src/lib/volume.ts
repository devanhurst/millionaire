import { ref, watch } from "vue";

const VOLUME_KEY = "millionaire:volume";

function load(): number {
  const stored = Number(localStorage.getItem(VOLUME_KEY));
  return localStorage.getItem(VOLUME_KEY) !== null && stored >= 0 && stored <= 1 ? stored : 1;
}

// Per-browser master volume (0–1) for sound played in this tab. Shared by the
// slider and every sound player, and synced across tabs via storage events.
export const volume = ref(load());

watch(volume, (value) => localStorage.setItem(VOLUME_KEY, String(value)));

window.addEventListener("storage", (event) => {
  if (event.key === VOLUME_KEY) volume.value = load();
});

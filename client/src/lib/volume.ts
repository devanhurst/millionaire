import { computed } from "vue";
import { state } from "@/state/store";

// The master volume (0–1): set from the control page and carried in the game
// state, so every screen playing sound follows it, local or remote.
export const volume = computed(() => state.settings.volume ?? 1);

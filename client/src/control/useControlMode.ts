import { ref, watch } from "vue";

// Which part of the show the control page is running: the main game or
// Fastest Finger. Space and the stage follow it. A setting of this browser.
export type ControlMode = "game" | "fastest-finger";

const STORAGE_KEY = "millionaire:control:mode";

function stored(): ControlMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === "fastest-finger" ? "fastest-finger" : "game";
  } catch {
    return "game";
  }
}

export const controlMode = ref<ControlMode>(stored());

watch(controlMode, (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Not saved; the mode still applies to this page.
  }
});

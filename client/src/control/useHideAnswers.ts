import { ref, watch } from "vue";

// For a host running the game alone from the control page: while on, the page
// shows no answer the audience hasn't seen yet, nor which one is correct.
// A setting of this browser only; the graphics are unaffected.
const STORAGE_KEY = "millionaire:control:hideAnswers";

function stored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export const hideAnswers = ref(stored());

watch(hideAnswers, (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // Not saved; the setting still applies to this page.
  }
});

export const toggleHideAnswers = () => (hideAnswers.value = !hideAnswers.value);

import { ref, watch } from "vue";

// For a host running the game alone from the control page: while on, the page
// doesn't give away which answer is correct until it is revealed. The answers
// and the question note still show, since they help the host read.
// A setting of this browser only; the graphics are unaffected.
const STORAGE_KEY = "millionaire:control:hideCorrect";

function stored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export const hideCorrect = ref(stored());

watch(hideCorrect, (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // Not saved; the setting still applies to this page.
  }
});

export const toggleHideCorrect = () => (hideCorrect.value = !hideCorrect.value);

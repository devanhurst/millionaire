import { onMounted, onUnmounted, readonly, ref } from "vue";

// Whether the control page's preview is muted. The toggle lives in the control
// page's document and the preview is a frame inside it, so the frame only hears
// about changes through the cross-document `storage` event.
const KEY = "millionaire:control:previewMuted";

export function readPreviewMuted(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function writePreviewMuted(muted: boolean) {
  try {
    localStorage.setItem(KEY, muted ? "1" : "0");
  } catch {
    // Storage unavailable: the choice just won't outlive the page.
  }
}

// Used by the preview frame to follow the control page's toggle.
export function usePreviewMuted() {
  const muted = ref(readPreviewMuted());
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) muted.value = readPreviewMuted();
  };
  onMounted(() => window.addEventListener("storage", onStorage));
  onUnmounted(() => window.removeEventListener("storage", onStorage));
  return readonly(muted);
}

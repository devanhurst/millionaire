import { computed, onUnmounted, ref } from "vue";
import { state, writerNow } from "@/state/store";

// The clock slides in, waits a second, then counts 30s down in half-second
// steps, and slides out 750ms after reaching zero.
const LEAD_IN_MS = 1000;
const STEP_MS = 500;
export const TOTAL_TENTHS = 300;
const STEP_TENTHS = 5;
const RUN_MS = (TOTAL_TENTHS / STEP_TENTHS) * STEP_MS;
// From starting the clock to its being gone.
export const PHONE_CALL_MS = LEAD_IN_MS + RUN_MS + 750;

export function usePhoneAFriendClock() {
  const now = ref(writerNow());
  const ticker = setInterval(() => (now.value = writerNow()), 50);
  onUnmounted(() => clearInterval(ticker));

  const elapsed = computed(() => {
    const { startedAt } = state.presentation.phoneAFriend;
    return startedAt === null ? null : now.value - startedAt;
  });

  const visible = computed(
    () =>
      elapsed.value !== null &&
      !state.presentation.phoneAFriend.endedEarly &&
      elapsed.value < PHONE_CALL_MS,
  );

  const tenthsLeft = computed(() => {
    if (elapsed.value === null) return TOTAL_TENTHS;
    const steps = Math.floor((elapsed.value - LEAD_IN_MS) / STEP_MS);
    const clamped = Math.min(Math.max(steps, 0), TOTAL_TENTHS / STEP_TENTHS);
    return TOTAL_TENTHS - clamped * STEP_TENTHS;
  });

  return { visible, tenthsLeft };
}

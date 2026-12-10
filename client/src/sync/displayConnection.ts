import { ref } from "vue";
import type { GameEvent, GameSnapshot } from "@/types";
import { applySnapshot, dispatchEvent, startRemoteView } from "@/state/store";
import { CloseCode } from "./protocol";
import { openRelaySocket } from "./relaySocket";

const CLOSE_MESSAGES: Record<number, string> = {
  [CloseCode.NoHost]: "This room hasn't been opened. Go online from the control page.",
  [CloseCode.BadDisplayKey]: "This link needs the host screen key. Copy the link again from the control page.",
  [CloseCode.Expired]: "This room expired.",
};

// A display on another machine: state and events come from the relay instead
// of the local BroadcastChannel. It keeps retrying, since an OBS source should
// recover by itself when the control page comes back.
export function connectDisplay(roomCode: string, graphic: string, key: string | null) {
  startRemoteView();
  const connected = ref(false);
  const everConnected = ref(false);
  const problem = ref<string | null>(null);

  const relay = openRelaySocket(roomCode, {
    onOpen: () => relay.send({ type: "identify", role: "display", graphic, ...(key ? { key } : {}) }),
    onMessage: (message) => {
      if (message.type === "identified") {
        connected.value = true;
        everConnected.value = true;
        problem.value = null;
      } else if (message.type === "state") {
        applySnapshot(message.state as GameSnapshot, message.sentAt);
      } else if (message.type === "event") {
        dispatchEvent(message.event as GameEvent);
      }
    },
    onClose: (code) => {
      connected.value = false;
      problem.value = CLOSE_MESSAGES[code] ?? null;
    },
  });

  return { connected, everConnected, problem };
}

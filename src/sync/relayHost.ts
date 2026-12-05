import { watch } from "vue";
import type { GameSnapshot, OptionLetter } from "@/types";
import { mutate, onGameEvent, onStateChange, snapshot, state } from "@/state/store";
import { newRoomCode, persistentId } from "@/lib/ids";
import { recordVote } from "@/state/actions";
import { CloseCode, type AudienceView, type RelayMessage } from "./protocol";
import { openRelaySocket, relayHost, type RelaySocket } from "./relaySocket";

const LOCK_NAME = "millionaire:relay-host";
const HOST_TOKEN_KEY = "millionaire:hostToken";

export function audienceView(s: GameSnapshot): AudienceView {
  const { voting, voteId } = s.askTheAudience;
  const question = s.question.question;
  return {
    voting,
    voteId,
    question: voting && question ? { text: question.text, answers: question.answers } : null,
  };
}

// Displays render results, never individual ballots.
function displayState(): GameSnapshot {
  const copy = snapshot();
  copy.askTheAudience.votes = {};
  return copy;
}

function setRoom(change: Partial<GameSnapshot["room"]>) {
  const changed = Object.entries(change).some(
    ([key, value]) => JSON.stringify(state.room[key as keyof GameSnapshot["room"]]) !== JSON.stringify(value),
  );
  if (changed) mutate((draft) => Object.assign(draft.room, change));
}

// Runs the room's single host connection for as long as this tab holds it.
function runHostSession(code: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    let relay: RelaySocket;
    let identified = false;
    let lastAudience = "";
    let lastDisplay = "";
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const sendAudience = (to?: string) => {
      const audience = audienceView(state);
      const json = JSON.stringify(audience);
      if (!to && json === lastAudience) return;
      if (!to) lastAudience = json;
      relay.send({ type: "audience", audience, to });
    };

    const sendDisplay = (to?: string) => {
      const display = displayState();
      if (!to) {
        const { rev: _rev, room: _room, ...content } = display;
        const json = JSON.stringify(content);
        if (json === lastDisplay) return;
        lastDisplay = json;
      }
      relay.send({ type: "state", state: display, sentAt: Date.now(), to });
    };

    // Votes arrive in bursts; one snapshot per burst is plenty for displays.
    const scheduleFlush = () => {
      if (!identified || flushTimer) return;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        sendDisplay();
        sendAudience();
      }, 50);
    };

    const onMessage = (message: RelayMessage) => {
      switch (message.type) {
        case "identified":
          identified = true;
          lastAudience = "";
          lastDisplay = "";
          setRoom({ status: "online", error: null });
          sendDisplay();
          sendAudience();
          return;
        case "hello":
          if (message.role === "display") sendDisplay(message.connId);
          else sendAudience(message.connId);
          return;
        case "vote":
          recordVote(message.voterId, message.voteId, message.answer as OptionLetter);
          return;
        case "presence":
          setRoom({ presence: { displays: message.displays, audience: message.audience } });
          return;
      }
    };

    const onClose = (closeCode: number) => {
      identified = false;
      if (signal.aborted) return;
      if (closeCode === CloseCode.OwnedByAnotherHost) {
        // Someone else owns this code; take a fresh one and reconnect there.
        finish();
        mutate((draft) => {
          draft.room.code = newRoomCode();
        });
        return;
      }
      if (closeCode === CloseCode.Replaced) {
        finish();
        setRoom({ online: false, status: "error", error: "Another control page took over this room." });
        return;
      }
      setRoom({ status: "connecting" });
    };

    relay = openRelaySocket(code, {
      onOpen: () =>
        relay.send({
          type: "identify",
          role: "host",
          token: persistentId(HOST_TOKEN_KEY),
          displayKey: state.room.displayKey ?? "",
        }),
      onMessage,
      onClose,
    });

    const stopState = onStateChange(scheduleFlush);
    const stopEvents = onGameEvent((event) => {
      if (identified) relay.send({ type: "event", event });
    });

    function finish() {
      if (flushTimer) clearTimeout(flushTimer);
      stopState();
      stopEvents();
      relay.close();
      resolve();
    }

    setRoom({ status: "connecting", error: null });
    signal.addEventListener("abort", finish, { once: true });
  });
}

// Every control tab calls this; a Web Lock makes exactly one of them the host,
// and another takes over when that tab closes. Without Web Locks (an insecure
// origin) each control tab connects and the relay keeps the newest.
export function useRelayHost() {
  if (!relayHost) return;
  let controller: AbortController | null = null;

  watch(
    () => [state.room.online, state.room.code, state.room.displayKey] as const,
    ([online, code, displayKey]) => {
      controller?.abort();
      controller = null;
      if (!online || !code || !displayKey) return;

      const current = new AbortController();
      controller = current;
      if (navigator.locks) {
        navigator.locks
          .request(LOCK_NAME, { signal: current.signal }, () => runHostSession(code, current.signal))
          .catch((error: DOMException) => {
            if (error.name !== "AbortError") console.error(error);
          });
      } else {
        void runHostSession(code, current.signal);
      }
    },
    { immediate: true },
  );

  window.addEventListener("pagehide", () => controller?.abort());
}

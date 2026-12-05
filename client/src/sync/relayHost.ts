import { watch } from "vue";
import type { GameSnapshot } from "@/types";
import { mutate, onGameEvent, onStateChange, snapshot, state } from "@/state/store";
import { newRoomCode, persistentId } from "@/lib/ids";
import { GRAPHIC_LINKS, HOST_GRAPHIC, newDisplayKeys } from "@/lib/graphicLinks";
import { CloseCode, type RelayMessage } from "./protocol";
import { openRelaySocket, relayHost, type RelaySocket } from "./relaySocket";
import { displayState } from "./redact";

const LOCK_NAME = "millionaire:relay-host";
const HOST_TOKEN_KEY = "millionaire:hostToken";

// Two versions of the game go out: the host screen's, and everyone else's.
const AUDIENCE_GRAPHICS = GRAPHIC_LINKS.map((link) => link.slug as string).filter((slug) => slug !== HOST_GRAPHIC);
const VARIANTS = [
  { graphic: HOST_GRAPHIC, graphics: [HOST_GRAPHIC] },
  { graphic: "player-screen", graphics: AUDIENCE_GRAPHICS },
];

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
    const lastSent = new Map<string, string>();
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    // Unchanged content isn't sent again. Ballots, connection status and
    // audience numbers reach no display, so they never cause a send.
    const sendDisplays = () => {
      const game = snapshot();
      for (const { graphic, graphics } of VARIANTS) {
        const display = displayState(game, graphic);
        const { rev: _rev, room: _room, audience, ...content } = display;
        const json = JSON.stringify({ ...content, onAir: [audience.code, audience.online] });
        if (lastSent.get(graphic) === json) continue;
        lastSent.set(graphic, json);
        relay.send({ type: "state", state: display, sentAt: Date.now(), graphics });
      }
    };

    const sendDisplay = (connId: string, graphic: string) =>
      relay.send({ type: "state", state: displayState(snapshot(), graphic), sentAt: Date.now(), to: connId });

    // Votes arrive in bursts; one snapshot per burst is plenty for displays.
    const scheduleFlush = () => {
      if (!identified || flushTimer) return;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        sendDisplays();
      }, 50);
    };

    const onMessage = (message: RelayMessage) => {
      switch (message.type) {
        case "identified":
          identified = true;
          lastSent.clear();
          setRoom({ status: "online", error: null });
          sendDisplays();
          return;
        case "hello":
          sendDisplay(message.connId, message.graphic);
          return;
        case "presence":
          setRoom({ presence: { displays: message.displays } });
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
          displayKeys: state.room.displayKeys ?? {},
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
    () => [state.room.online, state.room.code, JSON.stringify(state.room.displayKeys)] as const,
    ([online, code]) => {
      controller?.abort();
      controller = null;
      if (!online || !code) return;
      // A room saved before graphics had keys of their own gets them now.
      if (!state.room.displayKeys) {
        mutate((draft) => {
          draft.room.displayKeys = newDisplayKeys();
        });
        return;
      }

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

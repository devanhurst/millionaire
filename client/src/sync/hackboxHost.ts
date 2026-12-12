import { watch } from "vue";
import type { AudienceState } from "@/types";
import { mutate, state } from "@/state/store";
import { newAudienceRoom, recordVote } from "@/state/actions";
import { recordFastestFingerAnswer, syncRoster } from "@/state/fastestFinger";
import { translate } from "@/i18n";
import { hackboxBase } from "@/lib/hackbox";
import {
  audienceScreen,
  FASTEST_FINGER_EVENT,
  parseChoice,
  parseOrder,
  screenWatchKey,
  VOTE_EVENT,
} from "./hackboxScreens";

// Hosts the audience's Hackbox room from the control page. Hackbox relays the
// screens this sends to each phone and the votes back; the game itself stays
// here. See https://hackbox.ca/docs.

const LOCK_NAME = "millionaire:hackbox-host";
// Whoever connects with the room's host id is its host, so it never leaves
// this browser (it isn't in the game state that displays receive).
const HOST_ID_KEY = "millionaire:hackboxHostId";
const PING_INTERVAL_MS = 25_000;
// Hackbox closes with a code of 4000 or more when it won't take a connection.
const TERMINAL_CLOSE = 4000;
// Rejections that mean the room is gone, so a new one is needed.
const ROOM_GONE = /does not exist|expired|deleted/i;

interface Member {
  id: string;
  name: string;
  online: boolean;
}

type Envelope =
  | { type: "state.host"; payload: { members: Record<string, Member> } }
  | { type: "msg"; payload: { from: string; event: string; message: { value: unknown; ms?: number }; timestamp?: number } }
  | { type: "error"; payload: { message: string } };

function hostId(): string {
  let id = localStorage.getItem(HOST_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(HOST_ID_KEY, id);
  }
  return id;
}

function setAudience(change: Partial<AudienceState>) {
  const changed = Object.entries(change).some(
    ([key, value]) => state.audience[key as keyof AudienceState] !== value,
  );
  if (changed) mutate((draft) => Object.assign(draft.audience, change));
}

async function createRoom(): Promise<string> {
  const response = await fetch(`${hackboxBase}/api/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hostId: hostId() }),
  });
  const body = (await response.json().catch(() => null)) as { ok?: boolean; roomCode?: string; error?: string } | null;
  if (!response.ok || !body?.roomCode) throw new Error(body?.error ?? translate("errors.hackboxAnswered", { status: response.status }));
  return body.roomCode;
}

// Runs the room's host connection for as long as this tab holds the lock,
// reconnecting after network drops.
function runHostSession(code: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const socketUrl = `${hackboxBase.replace(/^http/, "ws")}/r/${code}?userId=${encodeURIComponent(hostId())}`;
    let socket: WebSocket | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = 500;
    let rejection: string | null = null;
    // Members who have been sent their screen on this connection.
    let members: string[] = [];
    let greeted = new Set<string>();

    const send = (type: string, payload: unknown) => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, payload }));
    };

    // Phones sharing a screen get it in one update.
    const sendScreens = (to: string[]) => {
      const groups = new Map<string, string[]>();
      for (const id of to) {
        const json = JSON.stringify(audienceScreen(state, id));
        groups.set(json, [...(groups.get(json) ?? []), id]);
      }
      for (const [json, ids] of groups) send("member.update", { to: ids, data: JSON.parse(json) });
    };

    const onEnvelope = (envelope: Envelope) => {
      switch (envelope.type) {
        case "state.host": {
          const all = Object.values(envelope.payload.members ?? {});
          members = all.map((member) => member.id);
          setAudience({ members: all.filter((member) => member.online).length });
          syncRoster(all.map(({ id, name, online }) => ({ id, name, online })));
          const newcomers = members.filter((id) => !greeted.has(id));
          newcomers.forEach((id) => greeted.add(id));
          if (newcomers.length) sendScreens(newcomers);
          return;
        }
        case "msg": {
          const { from, event, message } = envelope.payload;
          if (event === VOTE_EVENT) {
            const choice = parseChoice(message?.value);
            if (choice) recordVote(from, choice.voteId, choice.answer);
          } else if (event === FASTEST_FINGER_EVENT) {
            const order = parseOrder(message?.value);
            const ms = typeof message?.ms === "number" ? message.ms : NaN;
            if (order) recordFastestFingerAnswer(from, order.roundId, order.answer, ms);
          } else {
            return;
          }
          sendScreens([from]);
          return;
        }
        case "error":
          rejection = envelope.payload?.message ?? translate("errors.hackboxConnection");
          return;
      }
    };

    const connect = () => {
      rejection = null;
      greeted = new Set();
      socket = new WebSocket(socketUrl);
      socket.addEventListener("open", () => {
        retryDelay = 500;
        setAudience({ status: "online", error: null });
        pingTimer = setInterval(() => socket?.readyState === WebSocket.OPEN && socket.send("ping"), PING_INTERVAL_MS);
      });
      socket.addEventListener("message", (event: MessageEvent) => {
        if (typeof event.data !== "string" || event.data === "pong") return;
        try {
          onEnvelope(JSON.parse(event.data) as Envelope);
        } catch (error) {
          console.error("Bad Hackbox message", error);
        }
      });
      socket.addEventListener("close", (event: CloseEvent) => {
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = null;
        if (signal.aborted) return;
        if (event.code >= TERMINAL_CLOSE) {
          const reason = rejection ?? event.reason;
          finish();
          if (ROOM_GONE.test(reason)) {
            // Start over in a new room.
            newAudienceRoom();
          } else {
            setAudience({ online: false, status: "error", error: reason || translate("errors.hackboxRoom") });
          }
          return;
        }
        setAudience({ status: "connecting", members: 0 });
        retryTimer = setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 5000);
      });
    };

    // A phone's screen follows the vote and the Fastest Finger round: the
    // question when it opens, thanks or "voting has closed" after.
    const stopWatching = watch(() => screenWatchKey(state), () => sendScreens(members));

    function finish() {
      stopWatching();
      if (retryTimer) clearTimeout(retryTimer);
      if (pingTimer) clearInterval(pingTimer);
      const closing = socket;
      socket = null;
      closing?.close();
      resolve();
    }

    setAudience({ status: "connecting", error: null });
    signal.addEventListener("abort", finish, { once: true });
    connect();
  });
}

// Every control tab calls this; a Web Lock makes exactly one of them the host,
// and another takes over when that tab closes.
export function useHackboxHost() {
  let controller: AbortController | null = null;

  watch(
    () => [state.audience.online, state.audience.code] as const,
    ([online, code]) => {
      controller?.abort();
      controller = null;
      if (!online) return;

      const current = new AbortController();
      controller = current;
      const run = async () => {
        if (code) return runHostSession(code, current.signal);
        // The first tab to get the lock makes the room; the rest then find
        // its code in the game state.
        setAudience({ status: "connecting", error: null });
        try {
          const created = await createRoom();
          if (!current.signal.aborted) {
            mutate((draft) => {
              draft.audience.code = created;
            });
          }
        } catch (error) {
          if (!current.signal.aborted) {
            setAudience({
              online: false,
              status: "error",
              error: translate("errors.hackboxOpen", { reason: error instanceof Error ? error.message : String(error) }),
            });
          }
        }
      };

      if (navigator.locks) {
        navigator.locks.request(LOCK_NAME, { signal: current.signal }, run).catch((error: DOMException) => {
          if (error.name !== "AbortError") console.error(error);
        });
      } else {
        void run();
      }
    },
    { immediate: true },
  );

  window.addEventListener("pagehide", () => controller?.abort());
}

import PartySocket from "partysocket";
import { KEEPALIVE_PING, PARTY, type ClientMessage, type RelayMessage } from "./protocol";

const PING_INTERVAL_MS = 25_000;

// In production the site's own Worker forwards /parties/* to the relay, so the
// relay lives wherever the page does. Development points at `wrangler dev`.
export const relayHost: string | null =
  import.meta.env.VITE_RELAY_HOST || (typeof window === "undefined" ? null : window.location.host);

export interface RelaySocket {
  socket: PartySocket;
  send(message: ClientMessage): void;
  close(): void;
}

// Consumer NAT drops idle sockets after about a minute; the relay answers the
// ping at the edge without waking its Durable Object.
export function openRelaySocket(
  roomCode: string,
  handlers: {
    onOpen(): void;
    onMessage(message: RelayMessage): void;
    onClose?(code: number, reason: string): void;
  },
): RelaySocket {
  if (!relayHost) throw new Error("No relay host");

  const socket = new PartySocket({
    host: relayHost,
    party: PARTY,
    room: roomCode.toUpperCase(),
    minReconnectionDelay: 500,
    maxReconnectionDelay: 5000,
  });

  let pingTimer: ReturnType<typeof setInterval> | null = null;
  const stopPing = () => {
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = null;
  };

  socket.addEventListener("open", () => {
    stopPing();
    pingTimer = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) socket.send(KEEPALIVE_PING);
    }, PING_INTERVAL_MS);
    handlers.onOpen();
  });
  socket.addEventListener("message", (event: MessageEvent) => {
    if (typeof event.data !== "string" || event.data === "pong") return;
    try {
      handlers.onMessage(JSON.parse(event.data) as RelayMessage);
    } catch (error) {
      console.error("Bad relay message", error);
    }
  });
  socket.addEventListener("close", (event: CloseEvent) => {
    stopPing();
    handlers.onClose?.(event.code, event.reason);
  });

  return {
    socket,
    send(message) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    close() {
      stopPing();
      socket.close();
    },
  };
}

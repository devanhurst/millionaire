import type { GameEvent, GameSnapshot } from "@/types";

export type LocalMessage =
  | { t: "state"; state: GameSnapshot; sentAt: number }
  | { t: "event"; event: GameEvent }
  | { t: "hello" };

const CHANNEL_NAME = "millionaire";

let channel: BroadcastChannel | null = null;
const listeners = new Set<(message: LocalMessage) => void>();

// One channel per document: BroadcastChannel never delivers a post back to the
// object that sent it, which is what keeps a tab from hearing its own traffic.
function getChannel(): BroadcastChannel {
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<LocalMessage>) => {
      listeners.forEach((listener) => listener(event.data));
    };
  }
  return channel;
}

export function postLocal(message: LocalMessage) {
  getChannel().postMessage(message);
}

export function listenLocal(listener: (message: LocalMessage) => void): () => void {
  getChannel();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

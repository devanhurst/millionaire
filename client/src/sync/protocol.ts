// Shared by the client and the relay Worker, so it must stay free of DOM and
// app imports. The relay treats `state` and `event` payloads as opaque.

// The one graphic that shows the correct answer before it is revealed, and so
// the only one whose remote link needs a key.
export const HOST_GRAPHIC = "host-screen";

export type ClientMessage =
  | { type: "identify"; role: "host"; token: string; hostKey: string }
  | { type: "identify"; role: "display"; graphic: string; key?: string }
  // To one display (`to`), or to every display of the listed graphics.
  | { type: "state"; state: unknown; sentAt: number; to?: string; graphics?: string[] }
  | { type: "event"; event: unknown };

export type RelayMessage =
  | { type: "identified"; role: "host" | "display" }
  | { type: "hello"; connId: string; graphic: string }
  | { type: "presence"; displays: number }
  | { type: "state"; state: unknown; sentAt: number }
  | { type: "event"; event: unknown };

export const CloseCode = {
  NoHost: 4000,
  OwnedByAnotherHost: 4001,
  Replaced: 4002,
  BadDisplayKey: 4003,
  Expired: 4004,
} as const;

export const KEEPALIVE_PING = "ping";
export const KEEPALIVE_PONG = "pong";
export const PARTY = "main";

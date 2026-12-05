// Shared by the client and the relay Worker, so it must stay free of DOM and
// app imports. The relay treats `state` and `event` payloads as opaque.

export type Letter = "A" | "B" | "C" | "D";

export interface AudienceView {
  voting: boolean;
  voteId: string | null;
  question: { text: string; answers: Record<Letter, string> } | null;
}

export type ClientMessage =
  | { type: "identify"; role: "host"; token: string; displayKey: string }
  | { type: "identify"; role: "display"; key: string }
  | { type: "identify"; role: "audience"; voterId: string }
  | { type: "state"; state: unknown; sentAt: number; to?: string }
  | { type: "event"; event: unknown }
  | { type: "audience"; audience: AudienceView; to?: string }
  | { type: "vote"; voteId: string; answer: Letter };

export type RelayMessage =
  | { type: "identified"; role: "host" | "display" | "audience" }
  | { type: "hello"; connId: string; role: "display" | "audience" }
  | { type: "vote"; voterId: string; voteId: string; answer: Letter }
  | { type: "presence"; displays: number; audience: number }
  | { type: "state"; state: unknown; sentAt: number }
  | { type: "event"; event: unknown }
  | { type: "audience"; audience: AudienceView };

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

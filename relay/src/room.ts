import { Server, type Connection } from "partyserver";
import {
  CloseCode,
  KEEPALIVE_PING,
  KEEPALIVE_PONG,
  type ClientMessage,
  type RelayMessage,
} from "../../client/src/sync/protocol";

type ConnState = { role: "host" } | { role: "display"; graphic: string; key: string };

const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ID_LENGTH = 64;
const MAX_GRAPHICS = 32;

function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_ID_LENGTH;
}

function isKeyMap(value: unknown): value is Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length <= MAX_GRAPHICS && entries.every(([graphic, key]) => isId(graphic) && isId(key));
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Forwards traffic between one host (the control page holding the relay lock)
// and any number of displays. It holds no game state: a display that
// identifies is announced to the host, which answers it directly. Each graphic
// has its own display key, and the host sends each graphic only what it may
// see, so a link to one graphic opens no other. The DO hibernates, so per-connection state lives in
// connection attachments and room ownership lives in storage.
export class Room extends Server {
  static options = { hibernate: true };

  private ownerHash: string | null = null;
  private displayKeys: Record<string, string> = {};

  async onStart() {
    this.ownerHash = (await this.ctx.storage.get<string>("ownerHash")) ?? null;
    this.displayKeys = (await this.ctx.storage.get<Record<string, string>>("displayKeys")) ?? {};
    // Answered at the edge without waking the DO; does not survive eviction.
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair(KEEPALIVE_PING, KEEPALIVE_PONG),
    );
  }

  async onMessage(sender: Connection<ConnState>, raw: string | ArrayBuffer | ArrayBufferView) {
    if (typeof raw !== "string") return;
    let message: ClientMessage;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }

    if (message.type === "identify") {
      await this.identify(sender, message);
      return;
    }

    if (sender.state?.role === "host") this.fromHost(message);
  }

  onClose(connection: Connection<ConnState>) {
    if (connection.state) this.sendPresence(connection);
  }

  async onAlarm() {
    if (this.host()) {
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
      return;
    }
    for (const connection of this.getConnections()) {
      connection.close(CloseCode.Expired, "Room expired");
    }
    await this.ctx.storage.deleteAll();
    this.ownerHash = null;
    this.displayKeys = {};
  }

  private async identify(sender: Connection<ConnState>, message: Extract<ClientMessage, { type: "identify" }>) {
    if (message.role === "host") {
      if (!isId(message.token) || !isKeyMap(message.displayKeys)) return;
      const hash = await sha256(message.token);
      if (this.ownerHash && this.ownerHash !== hash) {
        sender.close(CloseCode.OwnedByAnotherHost, "Room belongs to another host");
        return;
      }
      // Last writer wins: a refreshed or crashed control page reclaims at once.
      for (const previous of this.connectionsWithRole("host")) {
        if (previous !== sender) previous.close(CloseCode.Replaced, "Replaced by a newer host");
      }
      if (this.ownerHash !== hash) await this.ctx.storage.put("ownerHash", hash);
      this.ownerHash = hash;
      await this.setDisplayKeys(message.displayKeys);
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
      sender.setState({ role: "host" });
      this.send(sender, { type: "identified", role: "host" });
      this.sendPresence();
      return;
    }

    if (!this.ownerHash) {
      sender.close(CloseCode.NoHost, "No host has opened this room");
      return;
    }

    if (message.role !== "display") return;
    if (!isId(message.graphic) || !isId(message.key) || this.keyFor(message.graphic) !== message.key) {
      sender.close(CloseCode.BadDisplayKey, "Invalid display link");
      return;
    }
    sender.setState({ role: "display", graphic: message.graphic, key: message.key });
    this.send(sender, { type: "identified", role: "display" });
    const host = this.host();
    if (host) this.send(host, { type: "hello", connId: sender.id, graphic: message.graphic });
    this.sendPresence();
  }

  private fromHost(message: ClientMessage) {
    switch (message.type) {
      case "state": {
        const graphics = Array.isArray(message.graphics) ? new Set(message.graphics) : null;
        this.toDisplays(
          (display, graphic) =>
            message.to !== undefined ? display.id === message.to : !graphics || graphics.has(graphic),
          { type: "state", state: message.state, sentAt: message.sentAt },
        );
        return;
      }
      case "event":
        this.toDisplays(() => true, { type: "event", event: message.event });
        return;
    }
  }

  private keyFor(graphic: string): string | null {
    return Object.hasOwn(this.displayKeys, graphic) ? this.displayKeys[graphic] : null;
  }

  // A display whose key changed is dropped; it has to be given its new link.
  private async setDisplayKeys(keys: Record<string, string>) {
    if (JSON.stringify(keys) === JSON.stringify(this.displayKeys)) return;
    this.displayKeys = { ...keys };
    await this.ctx.storage.put("displayKeys", this.displayKeys);
    await this.ctx.storage.delete("displayKey");
    for (const display of this.connectionsWithRole("display")) {
      const state = display.state as Extract<ConnState, { role: "display" }>;
      if (this.keyFor(state.graphic) !== state.key) {
        display.close(CloseCode.BadDisplayKey, "Display link was reset");
      }
    }
  }

  // partysocket keeps one id across reconnects, so `to` may match several
  // sockets; every open one gets the message.
  private toDisplays(include: (display: Connection<ConnState>, graphic: string) => boolean, message: RelayMessage) {
    const payload = JSON.stringify(message);
    for (const display of this.connectionsWithRole("display")) {
      const { graphic } = display.state as Extract<ConnState, { role: "display" }>;
      if (include(display, graphic)) display.send(payload);
    }
  }

  private sendPresence(closing?: Connection<ConnState>) {
    const host = this.host(closing);
    if (!host) return;
    let displays = 0;
    for (const connection of this.getConnections<ConnState>()) {
      if (connection !== closing && connection.state?.role === "display") displays += 1;
    }
    this.send(host, { type: "presence", displays });
  }

  private host(except?: Connection<ConnState>): Connection<ConnState> | null {
    for (const connection of this.connectionsWithRole("host")) {
      if (connection !== except) return connection;
    }
    return null;
  }

  private *connectionsWithRole(role: ConnState["role"]) {
    for (const connection of this.getConnections<ConnState>()) {
      if (connection.state?.role === role) yield connection;
    }
  }

  private send(connection: Connection<ConnState>, message: RelayMessage) {
    connection.send(JSON.stringify(message));
  }
}

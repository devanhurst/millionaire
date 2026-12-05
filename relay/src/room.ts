import { Server, type Connection } from "partyserver";
import {
  CloseCode,
  KEEPALIVE_PING,
  KEEPALIVE_PONG,
  type ClientMessage,
  type Letter,
  type RelayMessage,
} from "../../client/src/sync/protocol";

type ConnState =
  | { role: "host" }
  | { role: "display" }
  | { role: "audience"; voterId: string };

const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
const LETTERS = new Set<string>(["A", "B", "C", "D"]);
const MAX_ID_LENGTH = 64;

function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_ID_LENGTH;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Forwards traffic between one host (the control page holding the relay lock),
// any number of displays, and the voting audience. It holds no game state: a
// display or audience member that identifies is announced to the host, which
// answers it directly. The DO hibernates, so per-connection state lives in
// connection attachments and room ownership lives in storage.
export class Room extends Server {
  static options = { hibernate: true };

  private ownerHash: string | null = null;
  private displayKey: string | null = null;

  async onStart() {
    this.ownerHash = (await this.ctx.storage.get<string>("ownerHash")) ?? null;
    this.displayKey = (await this.ctx.storage.get<string>("displayKey")) ?? null;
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

    const role = sender.state?.role;
    if (role === "host") this.fromHost(message);
    else if (role === "audience") this.fromAudience(sender, message);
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
    this.displayKey = null;
  }

  private async identify(sender: Connection<ConnState>, message: Extract<ClientMessage, { type: "identify" }>) {
    if (message.role === "host") {
      if (!isId(message.token) || !isId(message.displayKey)) return;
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
      await this.setDisplayKey(message.displayKey);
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

    if (message.role === "display") {
      if (message.key !== this.displayKey) {
        sender.close(CloseCode.BadDisplayKey, "Invalid display link");
        return;
      }
      sender.setState({ role: "display" });
    } else if (message.role === "audience") {
      if (!isId(message.voterId)) return;
      sender.setState({ role: "audience", voterId: message.voterId });
    } else {
      return;
    }

    this.send(sender, { type: "identified", role: message.role });
    const host = this.host();
    if (host) this.send(host, { type: "hello", connId: sender.id, role: message.role });
    this.sendPresence();
  }

  private fromHost(message: ClientMessage) {
    switch (message.type) {
      case "state":
        this.route("display", message.to, {
          type: "state",
          state: message.state,
          sentAt: message.sentAt,
        });
        return;
      case "event":
        this.route("display", undefined, { type: "event", event: message.event });
        return;
      case "audience":
        this.route("audience", message.to, { type: "audience", audience: message.audience });
        return;
    }
  }

  private fromAudience(sender: Connection<ConnState>, message: ClientMessage) {
    if (message.type !== "vote" || sender.state?.role !== "audience") return;
    if (!isId(message.voteId) || !LETTERS.has(message.answer)) return;
    const host = this.host();
    if (!host) return;
    this.send(host, {
      type: "vote",
      voterId: sender.state.voterId,
      voteId: message.voteId,
      answer: message.answer as Letter,
    });
  }

  private async setDisplayKey(key: string) {
    if (key === this.displayKey) return;
    this.displayKey = key;
    await this.ctx.storage.put("displayKey", key);
    for (const display of this.connectionsWithRole("display")) {
      display.close(CloseCode.BadDisplayKey, "Display link was reset");
    }
  }

  // partysocket keeps one id across reconnects, so `to` may match several
  // sockets; every open one gets the message.
  private route(role: ConnState["role"], to: string | undefined, message: RelayMessage) {
    const payload = JSON.stringify(message);
    for (const connection of this.connectionsWithRole(role)) {
      if (to === undefined || connection.id === to) connection.send(payload);
    }
  }

  private sendPresence(closing?: Connection<ConnState>) {
    const host = this.host(closing);
    if (!host) return;
    let displays = 0;
    let audience = 0;
    for (const connection of this.getConnections<ConnState>()) {
      if (connection === closing) continue;
      if (connection.state?.role === "display") displays += 1;
      if (connection.state?.role === "audience") audience += 1;
    }
    this.send(host, { type: "presence", displays, audience });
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

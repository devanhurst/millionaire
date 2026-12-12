import { newId } from "./ids";
import { HOST_GRAPHIC } from "@/sync/protocol";

export { HOST_GRAPHIC };

export const GRAPHIC_LINKS = [
  { slug: "program" },
  { slug: "lower-third" },
  { slug: "money-tree" },
  { slug: "phone-a-friend" },
  { slug: "ask-the-audience" },
  { slug: "lights" },
  { slug: "host-screen" },
  { slug: "player-screen" },
  { slug: "sound" },
] as const;

// Only the host screen is locked with a key; every other link is public. The
// key is random to begin with, and the operator can change it to something
// easier to say and share.
export const MAX_HOST_KEY_LENGTH = 64;
export const newHostKey = () => newId();

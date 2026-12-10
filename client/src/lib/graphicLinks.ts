import { newId } from "./ids";
import { HOST_GRAPHIC } from "@/sync/protocol";

export { HOST_GRAPHIC };

export const GRAPHIC_LINKS = [
  { slug: "program", title: "Program (all on-air graphics)" },
  { slug: "lower-third", title: "Game (question, money strap, lifelines)" },
  { slug: "money-tree", title: "Money tree" },
  { slug: "phone-a-friend", title: "Phone-a-Friend clock only" },
  { slug: "ask-the-audience", title: "Ask the Audience only" },
  { slug: "lights", title: "Lights" },
  { slug: "host-screen", title: "Host screen" },
  { slug: "player-screen", title: "Player screen" },
  { slug: "sound", title: "Sound" },
] as const;

// Only the host screen is locked with a key; every other link is public. The
// key is random to begin with, and the operator can change it to something
// easier to say and share.
export const MAX_HOST_KEY_LENGTH = 64;
export const newHostKey = () => newId();

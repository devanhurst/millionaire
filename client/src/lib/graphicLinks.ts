import { newId } from "./ids";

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

// The one graphic that shows the correct answer before it is revealed. Every
// other display gets the game with the answer, notes and later questions left
// out (see sync/redact.ts).
export const HOST_GRAPHIC = "host-screen";

// A key per graphic, so the player's link can't be turned into the host's.
export const newDisplayKeys = (): Record<string, string> =>
  Object.fromEntries(GRAPHIC_LINKS.map((link) => [link.slug, newId()]));

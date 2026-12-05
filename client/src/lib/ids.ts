// Consonants only, so a random code never spells a word on air, and never
// collides with an app path such as /view or /control.
export const ROOM_CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
export const ROOM_CODE_PATTERN = `[${ROOM_CODE_LETTERS}]{4}`;
export const isRoomCode = (text: string) => new RegExp(`^${ROOM_CODE_PATTERN}$`).test(text);
const ID_ALPHABET = "abcdefghijkmnopqrstuvwxyz23456789";

function randomString(alphabet: string, length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export const newRoomCode = () => randomString(ROOM_CODE_LETTERS, 4);
export const newId = () => randomString(ID_ALPHABET, 16);

export function persistentId(storageKey: string): string {
  const existing = localStorage.getItem(storageKey);
  if (existing) return existing;
  const id = newId();
  localStorage.setItem(storageKey, id);
  return id;
}

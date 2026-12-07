// What fills a view behind its graphics, from its `bg` query parameter.
// `null` is transparent.
//
// - `?bg=transparent` keeps it clear, for an app that composites with alpha.
// - `?bg=00b140` (or `#00b140`, `0f0`, or a CSS colour name such as `magenta`)
//   paints it, for an app that can only chroma key the graphics out.
// - With no `bg`, or one that isn't a colour, a view is black when you look at
//   it on its own and clear when something composites it: in OBS, or framed
//   in another page such as the control page's preview. The host and player
//   screens fill a monitor, so they are always black by default.
export type BackgroundOption = { value: string; label: string };

// The choices the control page offers for its links. `auto` adds no `bg`.
export const BACKGROUND_OPTIONS: BackgroundOption[] = [
  { value: "auto", label: "Automatic (clear in OBS, black elsewhere)" },
  { value: "transparent", label: "Transparent" },
  { value: "000000", label: "Black" },
  { value: "00b140", label: "Chroma green" },
  { value: "0047bb", label: "Chroma blue" },
  { value: "ff00ff", label: "Magenta" },
];

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const NAME = /^[a-z]+$/i;

export function resolveBackground(
  param: unknown,
  { composited, screen }: { composited: boolean; screen: boolean },
): string | null {
  const value = typeof param === "string" ? param.trim() : "";
  if (/^(transparent|none|clear)$/i.test(value)) return null;
  const hex = HEX.exec(value);
  if (hex) return `#${hex[1].toLowerCase()}`;
  if (NAME.test(value) && isCssColour(value)) return value.toLowerCase();
  return screen || !composited ? "#000000" : null;
}

function isCssColour(value: string) {
  // Outside a browser (in tests) any word is taken; a browser checks it.
  return typeof CSS === "undefined" || CSS.supports("color", value);
}

// Whether something is compositing this page over other video: an OBS browser
// source, or a frame inside another page.
export function isComposited() {
  if ("obsstudio" in window) return true;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

// The query string a link needs for a background choice, with its `?` or `&`.
export const backgroundQuery = (choice: string, first: boolean) =>
  choice === "auto" ? "" : `${first ? "?" : "&"}bg=${encodeURIComponent(choice)}`;

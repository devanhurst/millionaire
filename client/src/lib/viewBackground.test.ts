import { describe, expect, it } from "vitest";
import { backgroundQuery, resolveBackground } from "./viewBackground";

const alone = { composited: false, screen: false };
const inObs = { composited: true, screen: false };
const screen = { composited: true, screen: true };

describe("view backgrounds", () => {
  it("are black on their own and clear when composited, by default", () => {
    expect(resolveBackground(undefined, alone)).toBe("#000000");
    expect(resolveBackground(undefined, inObs)).toBeNull();
  });

  it("are always black on the studio screens, by default", () => {
    expect(resolveBackground(undefined, screen)).toBe("#000000");
  });

  it("take a hex colour, with or without its #", () => {
    expect(resolveBackground("00B140", inObs)).toBe("#00b140");
    expect(resolveBackground("#0f0", inObs)).toBe("#0f0");
    expect(resolveBackground("00ff0080", alone)).toBe("#00ff0080");
  });

  it("take a colour name", () => {
    expect(resolveBackground("Magenta", inObs)).toBe("magenta");
  });

  it("can be forced clear, even on their own or on a screen", () => {
    expect(resolveBackground("transparent", alone)).toBeNull();
    expect(resolveBackground("none", screen)).toBeNull();
  });

  it("ignore anything that isn't a colour", () => {
    expect(resolveBackground("url(x)", inObs)).toBeNull();
    expect(resolveBackground("12345", alone)).toBe("#000000");
    expect(resolveBackground(["00ff00"], alone)).toBe("#000000");
  });

  it("add nothing to a link when automatic", () => {
    expect(backgroundQuery("auto", true)).toBe("");
    expect(backgroundQuery("00b140", true)).toBe("?bg=00b140");
    expect(backgroundQuery("transparent", false)).toBe("&bg=transparent");
  });
});

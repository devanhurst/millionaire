import { describe, expect, it } from "vitest";
import { isRoomCode, newRoomCode } from "./ids";

describe("room codes", () => {
  it("are always valid codes", () => {
    for (let i = 0; i < 200; i++) expect(isRoomCode(newRoomCode())).toBe(true);
  });

  it("can never be mistaken for an app path at the site root", () => {
    for (const path of ["VIEW", "VOTE", "HOME"]) expect(isRoomCode(path)).toBe(false);
  });
});

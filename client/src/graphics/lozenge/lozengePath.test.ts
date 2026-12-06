import { describe, expect, it } from "vitest";
import { lozengePath } from "./lozengePath";

const numbers = (path: string) => path.match(/-?\d+(\.\d+)?/g)!.map(Number);
const xs = (path: string) => numbers(path).filter((_, index) => index % 2 === 0);
const ys = (path: string) => numbers(path).filter((_, index) => index % 2 === 1);

describe("the lozenge outline", () => {
  it("is a closed shape that fills its box, point to point", () => {
    const path = lozengePath(600, 88);
    expect(path.startsWith("M ")).toBe(true);
    expect(path.endsWith("Z")).toBe(true);
    expect(Math.min(...xs(path))).toBe(0);
    expect(Math.max(...xs(path))).toBe(600);
    expect(Math.min(...ys(path))).toBe(0);
    expect(Math.max(...ys(path))).toBe(88);
  });

  it("puts its points halfway up, and keeps an inset stroke inside", () => {
    const path = lozengePath(600, 88, { inset: 2 });
    expect(path).toContain("C ");
    expect(numbers(path)).toEqual(expect.arrayContaining([2, 44, 598]));
    expect(Math.min(...xs(path))).toBe(2);
    expect(Math.max(...ys(path))).toBe(86);
  });

  it("stays a lozenge in a box narrower than its points", () => {
    const path = lozengePath(40, 88);
    expect(Math.min(...xs(path))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs(path))).toBeLessThanOrEqual(40);
  });
});

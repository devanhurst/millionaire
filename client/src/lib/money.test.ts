import { describe, expect, it } from "vitest";
import { formatMoney, formatRung } from "./money";

describe("formatMoney", () => {
  it("writes dollars by default", () => {
    expect(formatMoney(64000)).toBe("$64,000");
    expect(formatMoney(1000000)).toBe("$1,000,000");
  });

  it("writes whatever symbol the host typed, as is", () => {
    expect(formatMoney(500, "£")).toBe("£500");
    expect(formatMoney(32000, "€")).toBe("€32,000");
    expect(formatMoney(1000, "CA$")).toBe("CA$1,000");
    expect(formatMoney(250, "Kr ")).toBe("Kr 250");
    expect(formatMoney(250, "")).toBe("250");
  });

  it("keeps cents when the value has them", () => {
    expect(formatMoney(64000.5)).toBe("$64,000.50");
    expect(formatMoney(0.99, "£")).toBe("£0.99");
  });
});

describe("formatRung", () => {
  it("writes a top rung of exactly a million as MILLION, whatever the symbol", () => {
    expect(formatRung(1000000, true, "$")).toBe("$1 MILLION");
    expect(formatRung(1000000, true, "£")).toBe("£1 MILLION");
  });

  it("writes any other amount as a plain number", () => {
    expect(formatRung(1000000, false, "$")).toBe("$1,000,000");
    expect(formatRung(2000000, true, "$")).toBe("$2,000,000");
    expect(formatRung(10000000, true, "¥")).toBe("¥10,000,000");
    expect(formatRung(500000, true, "$")).toBe("$500,000");
  });
});

import { describe, expect, it } from "vitest";
import { centsToInput, formatCents, formatPrice, parsePriceToCents } from "../../src/lib/money";

describe("parsePriceToCents", () => {
  it.each([
    ["8", 800],
    ["8.5", 850],
    ["8.50", 850],
    ["$8.50", 850],
    [" 12 ", 1200],
    ["1,200", 120000],
    [".5", 50],
    ["0", 0],
    ["10000", 1_000_000],
  ])("%s -> %d", (input, cents) => {
    expect(parsePriceToCents(input)).toBe(cents);
  });

  it.each(["", "abc", "-3", "8.505", "1e3", "10000.01", "8..5", "$"])("rejects %j", (input) => {
    expect(parsePriceToCents(input)).toBeNull();
  });
});

describe("formatting", () => {
  it("formats cents as dollars", () => {
    expect(formatCents(41200)).toBe("$412.00");
    expect(formatCents(5)).toBe("$0.05");
  });
  it("drops .00 for whole-dollar prices", () => {
    expect(formatPrice(800)).toBe("$8");
    expect(formatPrice(850)).toBe("$8.50");
  });
  it("round-trips to an input string", () => {
    expect(centsToInput(850)).toBe("8.50");
    expect(centsToInput(800)).toBe("8");
  });
});

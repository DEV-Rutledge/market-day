import { describe, expect, it } from "vitest";

describe("toolchain", () => {
  it("has IndexedDB in tests", () => {
    expect(typeof indexedDB).toBe("object");
  });
});

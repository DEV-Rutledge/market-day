import { describe, expect, it } from "vitest";
import { pairs, ratio } from "../../scripts/contrast";

describe("contrast", () => {
  it.each(pairs)("%s", (_label, fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min);
  });
});

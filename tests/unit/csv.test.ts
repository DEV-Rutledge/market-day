import { describe, expect, it } from "vitest";
import type { Day, Sale } from "../../src/db/db";
import { salesCsv, slug, summaryCsv } from "../../src/services/csv";
import { summarize } from "../../src/services/summary";

const day: Day = {
  id: "d",
  date: "2026-12-19",
  marketName: 'Main St, "Saturday"',
  startedAt: 0,
  endedAt: 1,
  startCounts: {},
};
const at = new Date(2026, 11, 19, 9, 5).getTime();
const sales: Sale[] = [
  {
    id: "1",
    dayId: "d",
    productId: "p",
    productName: "=HYPERLINK(1)",
    qty: 2,
    priceCents: 850,
    method: "card",
    at,
  },
];

describe("csv", () => {
  it("writes sales rows, quoting commas and quotes and defusing formulas", () => {
    const csv = salesCsv([{ day, sales }]);
    const [header, line] = csv.trimEnd().split("\r\n");
    expect(header).toBe("date,market,time,product,qty,unit_price,total,method");
    expect(line).toBe(`2026-12-19,"Main St, ""Saturday""",09:05,'=HYPERLINK(1),2,8.50,17.00,card`);
  });

  it("writes a summary with totals per method", () => {
    const csv = summaryCsv(day, summarize(day, sales, []));
    expect(csv).toContain("TOTAL,2,17.00");
    expect(csv).toContain("TOTAL card,,17.00");
  });

  it("makes file-safe names", () => {
    expect(slug("Downtown Saturday Market!")).toBe("downtown-saturday-market");
    expect(slug("")).toBe("market");
  });
});

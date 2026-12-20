import { describe, expect, it } from "vitest";
import type { Day, Product, Sale } from "../../src/db/db";
import { compareSummaries, summarize } from "../../src/services/summary";

const products: Product[] = [
  {
    id: "b",
    name: "Sourdough",
    priceCents: 800,
    color: "peach",
    active: true,
    sortOrder: 1,
    createdAt: 0,
  },
  {
    id: "h",
    name: "Honey",
    priceCents: 1200,
    color: "sun",
    active: true,
    sortOrder: 2,
    createdAt: 0,
  },
  {
    id: "j",
    name: "Jam",
    priceCents: 700,
    color: "rose",
    active: true,
    sortOrder: 3,
    createdAt: 0,
  },
];
const day: Day = {
  id: "d1",
  date: "2026-12-19",
  marketName: "Downtown",
  startedAt: 0,
  endedAt: 1,
  startCounts: { b: 10, j: 5 },
};
const sale = (
  id: string,
  productId: string,
  productName: string,
  qty: number,
  priceCents: number,
  method: Sale["method"],
): Sale => ({
  id,
  dayId: "d1",
  productId,
  productName,
  qty,
  priceCents,
  method,
  at: Number(id),
});

describe("summarize", () => {
  const sales = [
    sale("1", "b", "Sourdough", 2, 800, "cash"),
    sale("2", "h", "Honey", 3, 1200, "card"),
    sale("3", "b", "Sourdough", 1, 800, "other"),
  ];
  const s = summarize(day, sales, products);

  it("totals money, items and methods", () => {
    expect(s.totalCents).toBe(2400 + 3600);
    expect(s.items).toBe(6);
    expect(s.salesCount).toBe(3);
    expect(s.byMethod).toEqual({ cash: 1600, card: 3600, other: 800 });
  });

  it("lists products by money made, with leftovers, including unsold counted ones", () => {
    expect(s.lines.map((l) => [l.name, l.qty, l.totalCents, l.start, l.left])).toEqual([
      ["Honey", 3, 3600, null, null],
      ["Sourdough", 3, 2400, 10, 7],
      ["Jam", 0, 0, 5, 5],
    ]);
    expect(s.best?.name).toBe("Honey");
  });

  it("has no best seller on an empty day", () => {
    expect(summarize({ ...day, startCounts: {} }, [], products).best).toBeNull();
  });

  it("compares two days by product", () => {
    const other = summarize(day, [sale("4", "j", "Jam", 4, 700, "cash")], products);
    const rows = compareSummaries(s, other);
    expect(rows.map((r) => [r.name, r.a?.qty ?? null, r.b?.qty ?? null])).toEqual([
      ["Honey", 3, null],
      ["Jam", 0, 4],
      ["Sourdough", 3, 0],
    ]);
  });
});

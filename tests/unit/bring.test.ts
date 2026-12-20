import { describe, expect, it } from "vitest";
import type { Day, Product, Sale } from "../../src/db/db";
import { bringList, bringText, marketsWithHistory, soldOutAt } from "../../src/services/bring";

const product = (id: string, sortOrder: number, active = true): Product => ({
  id,
  name: id,
  priceCents: 500,
  color: "sun",
  active,
  sortOrder,
  createdAt: 0,
});
const day = (id: string, date: string, startCounts = {}, extra: Partial<Day> = {}): Day => ({
  id,
  date,
  marketName: "Downtown",
  startedAt: 0,
  endedAt: 1,
  startCounts,
  ...extra,
});
let n = 0;
const sale = (dayId: string, productId: string, qty: number, at = ++n): Sale => ({
  id: `s${++n}`,
  dayId,
  productId,
  productName: productId,
  qty,
  priceCents: 500,
  method: "cash",
  at,
});
const products = [product("Jam", 2), product("Bread", 1)];
const suggest = (days: Day[], sales: Sale[], market = "Downtown") =>
  Object.fromEntries(
    bringList(market, days, sales, products).lines.map((l) => [l.name, l.suggest]),
  );

describe("bringList", () => {
  it("averages past days and rounds up, in product order", () => {
    const days = [day("a", "2026-12-05", { Bread: 20 }), day("b", "2026-12-12", { Bread: 20 })];
    const sales = [sale("a", "Bread", 7), sale("b", "Bread", 10), sale("b", "Jam", 3)];
    const { lines, daysUsed } = bringList("Downtown", days, sales, products);
    expect(daysUsed).toBe(2);
    expect(lines.map((l) => [l.name, l.suggest])).toEqual([
      ["Bread", 9],
      ["Jam", 3],
    ]);
    expect(lines[0]!.last).toEqual({ sold: 10, brought: 20, soldOutAt: null });
  });

  it("suggests a quarter more after a sell-out, and says when it ran out", () => {
    const sales = [sale("a", "Bread", 6, 100), sale("a", "Bread", 4, 200)];
    const { lines } = bringList(
      "Downtown",
      [day("a", "2026-12-05", { Bread: 10 })],
      sales,
      products,
    );
    expect(lines[0]!.suggest).toBe(13);
    expect(lines[0]!.last!.soldOutAt).toBe(200);
  });

  it("uses what really sold when it went past the count", () => {
    expect(suggest([day("a", "2026-12-05", { Bread: 4 })], [sale("a", "Bread", 9)]).Bread).toBe(9);
  });

  it("uses only the last 3 ended days at that market", () => {
    const days = [
      day("old", "2026-11-01"),
      day("a", "2026-12-01"),
      day("b", "2026-12-02"),
      day("c", "2026-12-03"),
      day("else", "2026-12-04", {}, { marketName: "Riverside" }),
      day("open", "2026-12-05", {}, { endedAt: null }),
    ];
    const sales = [
      ...["a", "b", "c"].map((d) => sale(d, "Bread", 5)),
      ...["old", "else", "open"].map((d) => sale(d, "Bread", 100)),
    ];
    expect(suggest(days, sales).Bread).toBe(5);
    expect(suggest(days, sales, " downtown ").Bread).toBe(5);
  });

  it("gives no number for something never brought, and 0 for something that didn't sell", () => {
    const s = suggest([day("a", "2026-12-05", { Jam: 5 })], []);
    expect(s).toEqual({ Bread: null, Jam: 0 });
  });

  it("leaves out hidden products", () => {
    const all = [product("Gone", 1, false), ...products];
    const { lines } = bringList("Downtown", [day("a", "2026-12-05")], [sale("a", "Gone", 2)], all);
    expect(lines.map((l) => l.name)).not.toContain("Gone");
  });
});

it("lists markets newest first, once each, skipping empty days", () => {
  const days = [
    day("a", "2026-12-01"),
    day("b", "2026-12-08", {}, { marketName: "Riverside" }),
    day("c", "2026-12-15", {}, { marketName: "downtown" }),
    day("empty", "2026-12-16", {}, { marketName: "Nowhere" }),
  ];
  const sales = ["a", "b", "c"].map((d) => sale(d, "Jam", 1));
  expect(marketsWithHistory(days, sales)).toEqual(["downtown", "Riverside"]);
});

it("doesn't call an uncounted product sold out", () => {
  expect(soldOutAt(day("a", "2026-12-01"), [sale("a", "Jam", 5)], "Jam")).toBeNull();
});

it("writes a list without the skips and unknowns", () => {
  const line = (name: string, suggest: number | null) => ({
    productId: name,
    name,
    suggest,
    last: null,
  });
  expect(bringText("Downtown", [line("Bread", 13), line("Jam", 0), line("Eggs", null)])).toBe(
    "Bring to Downtown:\n13 × Bread",
  );
});

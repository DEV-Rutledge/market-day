import { describe, expect, it } from "vitest";
import { db, getMeta } from "../../src/db/db";
import {
  endDay,
  getOpenDay,
  itemCount,
  recordSale,
  remaining,
  salesForDay,
  startDay,
  todayIso,
  totalCents,
  undoLastSale,
} from "../../src/services/days";
import { addProduct, updateProduct } from "../../src/services/products";

async function setup() {
  const bread = await addProduct({ name: "Sourdough", priceCents: 800, color: "peach" });
  const honey = await addProduct({ name: "Honey", priceCents: 1200, color: "sun" });
  const day = await startDay({
    marketName: "Downtown",
    date: "2026-12-19",
    startCounts: { [bread.id]: 2, [honey.id]: null },
  });
  return { bread, honey, day };
}

describe("market days", () => {
  it("formats today's local date", () => {
    expect(todayIso(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("starts one day at a time and remembers the market name", async () => {
    const { day } = await setup();
    expect((await getOpenDay())?.id).toBe(day.id);
    expect(day.startCounts).toEqual({ [Object.keys(day.startCounts)[0]!]: 2 });
    await expect(startDay({ marketName: "", date: "2026-12-19", startCounts: {} })).rejects.toThrow(
      /already open/,
    );
    expect(await getMeta("lastMarketName", "")).toBe("Downtown");
  });

  it("records sales with price snapshots and totals", async () => {
    const { bread, honey, day } = await setup();
    await recordSale(day.id, bread.id, "cash");
    await recordSale(day.id, honey.id, "card", 2);
    await updateProduct(honey.id, { name: "Raw honey", priceCents: 1500, color: "sun" });
    const sales = await salesForDay(day.id);
    expect(totalCents(sales)).toBe(800 + 2 * 1200);
    expect(itemCount(sales)).toBe(3);
    expect(sales[1]).toMatchObject({ productName: "Honey", priceCents: 1200, method: "card" });
  });

  it("tracks what's left, allows going negative, and has no count for uncounted products", async () => {
    const { bread, honey, day } = await setup();
    for (let i = 0; i < 3; i++) await recordSale(day.id, bread.id, "cash");
    const sales = await salesForDay(day.id);
    expect(remaining(day, sales, bread.id)).toBe(-1);
    expect(remaining(day, sales, honey.id)).toBeNull();
  });

  it("undoes the most recent sale, repeatedly", async () => {
    const { bread, honey, day } = await setup();
    await recordSale(day.id, bread.id, "cash");
    await recordSale(day.id, honey.id, "card");
    expect((await undoLastSale(day.id))?.productName).toBe("Honey");
    expect((await undoLastSale(day.id))?.productName).toBe("Sourdough");
    expect(await undoLastSale(day.id)).toBeNull();
  });

  it("closes a day: no more sales, no undo, counts toward the backup reminder", async () => {
    const { bread, day } = await setup();
    await recordSale(day.id, bread.id, "other");
    await endDay(day.id);
    expect(await getOpenDay()).toBeUndefined();
    await expect(recordSale(day.id, bread.id, "cash")).rejects.toThrow(/closed/);
    expect(await undoLastSale(day.id)).toBeNull();
    expect(await db.sales.count()).toBe(1);
    expect(await getMeta("daysSinceBackup", 0)).toBe(1);
  });

  it("rejects bad quantities and counts", async () => {
    const { bread, day } = await setup();
    await expect(recordSale(day.id, bread.id, "cash", 0)).rejects.toThrow();
    await endDay(day.id);
    await expect(
      startDay({ marketName: "", date: "2026-12-20", startCounts: { [bread.id]: -1 } }),
    ).rejects.toThrow();
    await expect(startDay({ marketName: "", date: "Dec 20", startCounts: {} })).rejects.toThrow();
  });
});

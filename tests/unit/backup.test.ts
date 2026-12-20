import { describe, expect, it } from "vitest";
import { db, getMeta } from "../../src/db/db";
import {
  eraseEverything,
  exportBackup,
  parseBackup,
  restoreBackup,
} from "../../src/services/backup";
import { endDay, recordSale, startDay } from "../../src/services/days";
import { addProduct } from "../../src/services/products";

async function seed() {
  const p = await addProduct({ name: "Honey", priceCents: 1200, color: "sun" });
  const d = await startDay({
    marketName: "Downtown",
    date: "2026-12-19",
    startCounts: { [p.id]: 4 },
  });
  await recordSale(d.id, p.id, "cash", 2);
  await endDay(d.id);
}

describe("backup", () => {
  it("round-trips everything through a file", async () => {
    await seed();
    const text = JSON.stringify(await exportBackup());
    await eraseEverything();
    expect(await db.sales.count()).toBe(0);

    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    await restoreBackup(parsed.data);
    expect(await db.products.count()).toBe(1);
    expect(await db.days.count()).toBe(1);
    expect((await db.sales.toArray())[0]).toMatchObject({ qty: 2, priceCents: 1200 });
    expect(await getMeta("daysSinceBackup", -1)).toBe(0);
  });

  it.each([
    ["not json", "{oops"],
    ["another app", JSON.stringify({ app: "other", version: 1 })],
    [
      "wrong types",
      JSON.stringify({
        app: "market-day",
        version: 1,
        exportedAt: 1,
        products: [{}],
        days: [],
        sales: [],
      }),
    ],
  ])("rejects %s without touching data", async (_label, text) => {
    await seed();
    const r = parseBackup(text);
    expect(r.ok).toBe(false);
    expect(await db.sales.count()).toBe(1);
  });

  it("rejects sales that point at a missing day", async () => {
    await seed();
    const b = await exportBackup();
    b.days = [];
    const r = parseBackup(JSON.stringify(b));
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/missing day/) });
  });
});

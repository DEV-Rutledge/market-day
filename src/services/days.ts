import { db, getMeta, newId, setMeta, type Day, type Method, type Sale } from "../db/db";
import { isoDate, marketName as marketNameSchema, startCount } from "../lib/schema";

export const BACKUP_REMINDER_EVERY = 5;

/** Local calendar date as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function getOpenDay(): Promise<Day | undefined> {
  return db.days.filter((d) => d.endedAt === null).first();
}

export async function startDay(input: {
  marketName: string;
  date: string;
  startCounts: Record<string, number | null | undefined>;
}): Promise<Day> {
  const name = marketNameSchema.parse(input.marketName);
  const date = isoDate.parse(input.date);
  const counts: Record<string, number> = {};
  for (const [productId, n] of Object.entries(input.startCounts)) {
    if (n === null || n === undefined) continue;
    counts[productId] = startCount.parse(n);
  }
  return db.transaction("rw", db.days, db.meta, async () => {
    if (await getOpenDay()) throw new Error("A market day is already open. End it first.");
    const day: Day = {
      id: newId(),
      date,
      marketName: name,
      startedAt: Date.now(),
      endedAt: null,
      startCounts: counts,
    };
    await db.days.add(day);
    if (name) await setMeta("lastMarketName", name);
    return day;
  });
}

export async function recordSale(
  dayId: string,
  productId: string,
  method: Method,
  qty = 1,
): Promise<Sale> {
  if (!Number.isInteger(qty) || qty < 1 || qty > 1000)
    throw new Error("Quantity must be 1 to 1000");
  return db.transaction("rw", db.days, db.products, db.sales, async () => {
    const day = await db.days.get(dayId);
    if (!day || day.endedAt !== null) throw new Error("This market day is closed");
    const product = await db.products.get(productId);
    if (!product) throw new Error("That product no longer exists");
    // Strictly increasing per day, so "most recent" is never ambiguous (undo, ordering).
    const prev = (await db.sales.where("dayId").equals(dayId).sortBy("at")).at(-1);
    const at = Math.max(Date.now(), (prev?.at ?? 0) + 1);
    const sale: Sale = {
      id: newId(),
      dayId,
      productId,
      productName: product.name,
      qty,
      priceCents: product.priceCents,
      method,
      at,
    };
    await db.sales.add(sale);
    return sale;
  });
}

/** Removes the most recent sale of an open day. Returns it, or null if there was none. */
export async function undoLastSale(dayId: string): Promise<Sale | null> {
  return db.transaction("rw", db.days, db.sales, async () => {
    const day = await db.days.get(dayId);
    if (!day || day.endedAt !== null) return null;
    const sales = await db.sales.where("dayId").equals(dayId).sortBy("at");
    const last = sales.at(-1);
    if (!last) return null;
    await db.sales.delete(last.id);
    return last;
  });
}

export async function endDay(dayId: string): Promise<void> {
  await db.transaction("rw", db.days, db.meta, async () => {
    const day = await db.days.get(dayId);
    if (!day || day.endedAt !== null) return;
    await db.days.update(dayId, { endedAt: Date.now() });
    const n = await getMeta<number>("daysSinceBackup", 0);
    await setMeta("daysSinceBackup", n + 1);
  });
}

export async function deleteDay(dayId: string): Promise<void> {
  await db.transaction("rw", db.days, db.sales, async () => {
    await db.sales.where("dayId").equals(dayId).delete();
    await db.days.delete(dayId);
  });
}

export async function salesForDay(dayId: string): Promise<Sale[]> {
  return db.sales.where("dayId").equals(dayId).sortBy("at");
}

export function soldQty(sales: Sale[], productId: string): number {
  return sales.reduce((n, s) => (s.productId === productId ? n + s.qty : n), 0);
}

/** Starting count minus sold, or null when the product has no starting count. Can go negative. */
export function remaining(day: Day, sales: Sale[], productId: string): number | null {
  const start = day.startCounts[productId];
  return start === undefined ? null : start - soldQty(sales, productId);
}

export function totalCents(sales: Sale[]): number {
  return sales.reduce((n, s) => n + s.qty * s.priceCents, 0);
}

export function itemCount(sales: Sale[]): number {
  return sales.reduce((n, s) => n + s.qty, 0);
}

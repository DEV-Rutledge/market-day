import Dexie, { type EntityTable } from "dexie";

export const METHODS = ["cash", "card", "other"] as const;
export type Method = (typeof METHODS)[number];

export interface Product {
  id: string;
  name: string;
  priceCents: number;
  color: string;
  active: boolean;
  sortOrder: number;
  createdAt: number;
}

export interface Day {
  id: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  marketName: string;
  startedAt: number;
  endedAt: number | null;
  /** Starting count per product id. A product left out has no count. */
  startCounts: Record<string, number>;
}

export interface Sale {
  id: string;
  dayId: string;
  productId: string;
  /** Snapshot at the time of sale, so later edits never change past days. */
  productName: string;
  qty: number;
  /** Unit price snapshot, in cents. */
  priceCents: number;
  method: Method;
  at: number;
}

export interface Meta {
  key: string;
  value: unknown;
}

export class MarketDayDB extends Dexie {
  products!: EntityTable<Product, "id">;
  days!: EntityTable<Day, "id">;
  sales!: EntityTable<Sale, "id">;
  meta!: EntityTable<Meta, "key">;

  constructor(name = "market-day") {
    super(name);
    this.version(1).stores({
      products: "id, sortOrder",
      days: "id, startedAt",
      sales: "id, dayId, at",
      meta: "key",
    });
  }
}

export const db = new MarketDayDB();

export function newId(): string {
  return crypto.randomUUID();
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await db.meta.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

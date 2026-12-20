import { z } from "zod";
import { METHODS } from "../db/db";
import { PRODUCT_COLORS } from "./colors";
import { MAX_PRICE_CENTS } from "./money";

const colorIds = PRODUCT_COLORS.map((c) => c.id) as [string, ...string[]];

export const productInput = z.object({
  name: z.string().trim().min(1, "Give it a name").max(40, "Keep the name under 40 characters"),
  priceCents: z.number().int().min(0).max(MAX_PRICE_CENTS),
  color: z.enum(colorIds),
});
export type ProductInput = z.infer<typeof productInput>;

export const startCount = z.number().int().min(0).max(100_000);
export const marketName = z.string().trim().max(60);
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const product = productInput.extend({
  id: z.string().min(1).max(64),
  active: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.number().int().nonnegative(),
});

const day = z.object({
  id: z.string().min(1).max(64),
  date: isoDate,
  marketName,
  startedAt: z.number().int().nonnegative(),
  endedAt: z.number().int().nonnegative().nullable(),
  startCounts: z.record(z.string(), startCount),
});

const sale = z.object({
  id: z.string().min(1).max(64),
  dayId: z.string().min(1).max(64),
  productId: z.string().min(1).max(64),
  productName: z.string().max(40),
  qty: z.number().int().min(1).max(1000),
  priceCents: z.number().int().min(0).max(MAX_PRICE_CENTS),
  method: z.enum(METHODS),
  at: z.number().int().nonnegative(),
});

export const backupFile = z.object({
  app: z.literal("market-day"),
  version: z.literal(1),
  exportedAt: z.number().int().nonnegative(),
  products: z.array(product).max(10_000),
  days: z.array(day).max(100_000),
  sales: z.array(sale).max(1_000_000),
});
export type BackupFile = z.infer<typeof backupFile>;

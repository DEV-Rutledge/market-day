import type { Day, Product, Sale } from "../db/db";
import { formatPrice } from "../lib/money";
import { remaining } from "./days";

export const MAX_PHOTOS = 3;
/** More than this won't fit on the picture at a size people can read on a phone. */
export const MAX_PICTURE_ITEMS = 10;

export interface PostText {
  headline: string;
  market: string;
  note: string;
}
export type PostItem = Pick<Product, "name" | "priceCents">;

/** Products to tick at first: everything active, minus what's already sold out today. */
export function availableToday(products: Product[], day: Day | null, sales: Sale[]): Product[] {
  return products.filter((p) => {
    if (!p.active) return false;
    const left = day ? remaining(day, sales, p.id) : null;
    return left === null || left > 0;
  });
}

export function caption({ headline, market, note }: PostText, items: PostItem[]): string {
  // "At home" already has its "at".
  const place = market.trim().replace(/^at\s+/i, "");
  const title = [headline.trim() || "Fresh today", place].filter(Boolean).join(" at ");
  const list = items.map((i) => `• ${i.name} ${formatPrice(i.priceCents)}`).join("\n");
  return [title, list, note.trim()].filter(Boolean).join("\n\n");
}

export function pictureItems<T>(items: T[]): { shown: T[]; more: number } {
  if (items.length <= MAX_PICTURE_ITEMS) return { shown: items, more: 0 };
  return { shown: items.slice(0, MAX_PICTURE_ITEMS), more: items.length - MAX_PICTURE_ITEMS };
}

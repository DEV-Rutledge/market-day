import type { Day, Product, Sale } from "../db/db";
import { summarize } from "./summary";

/** How many past days at a market the suggestion looks at. */
export const BRING_DAYS = 3;
/** After a sell-out we only know demand was at least what you brought, so suggest a quarter more. */
export const SOLD_OUT_BUMP = 1.25;

export interface BringLine {
  productId: string;
  name: string;
  /** How many to bring. 0 means it didn't sell. Null means there's nothing to go on yet. */
  suggest: number | null;
  /** The last day this product was at the market. */
  last: { sold: number; brought: number | null; soldOutAt: number | null } | null;
}

const sameMarket = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const newestFirst = (a: Day, b: Day) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt;

/** Ended days with something in them, newest first. */
function pastDays(days: Day[], sales: Sale[]): Day[] {
  const withSales = new Set(sales.map((s) => s.dayId));
  return days
    .filter(
      (d) => d.endedAt !== null && (withSales.has(d.id) || Object.keys(d.startCounts).length > 0),
    )
    .sort(newestFirst);
}

/** Market names with past days, most recent first. Days without a name are "". */
export function marketsWithHistory(days: Day[], sales: Sale[]): string[] {
  const out: string[] = [];
  for (const d of pastDays(days, sales)) {
    if (!out.some((m) => sameMarket(m, d.marketName))) out.push(d.marketName);
  }
  return out;
}

/** When the starting count ran out, or null if it didn't (or wasn't counted). */
export function soldOutAt(day: Day, daySales: Sale[], productId: string): number | null {
  const start = day.startCounts[productId];
  if (!start) return null;
  let sold = 0;
  for (const s of [...daySales].sort((a, b) => a.at - b.at)) {
    if (s.productId !== productId) continue;
    sold += s.qty;
    if (sold >= start) return s.at;
  }
  return null;
}

/**
 * What to bring next time to one market: the average of up to BRING_DAYS past days there, rounded up.
 * A sold-out day counts as a quarter more than was brought.
 */
export function bringList(
  market: string,
  days: Day[],
  sales: Sale[],
  products: Product[],
): { lines: BringLine[]; daysUsed: number } {
  const used = pastDays(days, sales)
    .filter((d) => sameMarket(d.marketName, market))
    .slice(0, BRING_DAYS)
    .map((day) => {
      const daySales = sales.filter((s) => s.dayId === day.id);
      return { day, daySales, summary: summarize(day, daySales, products) };
    });

  const lines = products
    .filter((p) => p.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p): BringLine => {
      const wanted: number[] = [];
      let last: BringLine["last"] = null;
      for (const { day, daySales, summary } of used) {
        const l = summary.lines.find((x) => x.productId === p.id);
        if (!l || (l.qty === 0 && !l.start)) continue; // wasn't there that day
        const out = soldOutAt(day, daySales, p.id);
        wanted.push(out !== null ? Math.max(l.qty, Math.ceil(l.start! * SOLD_OUT_BUMP)) : l.qty);
        last ??= { sold: l.qty, brought: l.start, soldOutAt: out };
      }
      const suggest = wanted.length
        ? Math.ceil(wanted.reduce((n, x) => n + x, 0) / wanted.length)
        : null;
      return { productId: p.id, name: p.name, suggest, last };
    });
  return { lines, daysUsed: used.length };
}

/** A plain-text packing list to send or print. */
export function bringText(market: string, lines: BringLine[]): string {
  const rows = lines.filter((l) => l.suggest).map((l) => `${l.suggest} × ${l.name}`);
  return [`Bring to ${market || "the market"}:`, ...rows].join("\n");
}

import { METHODS, type Day, type Method, type Product, type Sale } from "../db/db";

export interface ProductLine {
  productId: string;
  name: string;
  qty: number;
  totalCents: number;
  start: number | null;
  left: number | null;
}

export interface DaySummary {
  totalCents: number;
  items: number;
  salesCount: number;
  byMethod: Record<Method, number>;
  lines: ProductLine[];
  best: ProductLine | null;
}

/** Totals for one day. Lines cover every product that sold or had a starting count. */
export function summarize(day: Day, sales: Sale[], products: Product[]): DaySummary {
  const byMethod = Object.fromEntries(METHODS.map((m) => [m, 0])) as Record<Method, number>;
  const lines = new Map<string, ProductLine>();
  const names = new Map(products.map((p) => [p.id, p.name]));

  const line = (productId: string): ProductLine => {
    let l = lines.get(productId);
    if (!l) {
      const start = day.startCounts[productId] ?? null;
      l = {
        productId,
        name: names.get(productId) ?? "Removed product",
        qty: 0,
        totalCents: 0,
        start,
        left: start,
      };
      lines.set(productId, l);
    }
    return l;
  };

  let totalCents = 0;
  let items = 0;
  for (const s of sales) {
    const amount = s.qty * s.priceCents;
    totalCents += amount;
    items += s.qty;
    byMethod[s.method] += amount;
    const l = line(s.productId);
    l.name = s.productName; // the name it sold under that day
    l.qty += s.qty;
    l.totalCents += amount;
    if (l.left !== null) l.left -= s.qty;
  }
  for (const productId of Object.keys(day.startCounts)) line(productId);

  const sorted = [...lines.values()].sort(
    (a, b) => b.totalCents - a.totalCents || b.qty - a.qty || a.name.localeCompare(b.name),
  );
  const best = sorted[0] && sorted[0].qty > 0 ? sorted[0] : null;
  return { totalCents, items, salesCount: sales.length, byMethod, lines: sorted, best };
}

export interface CompareRow {
  productId: string;
  name: string;
  a: { qty: number; totalCents: number } | null;
  b: { qty: number; totalCents: number } | null;
}

/** Side-by-side product rows for two day summaries, ordered by combined sales. */
export function compareSummaries(a: DaySummary, b: DaySummary): CompareRow[] {
  const rows = new Map<string, CompareRow>();
  for (const [key, s] of [
    ["a", a],
    ["b", b],
  ] as const) {
    for (const l of s.lines) {
      const row = rows.get(l.productId) ?? {
        productId: l.productId,
        name: l.name,
        a: null,
        b: null,
      };
      row[key] = { qty: l.qty, totalCents: l.totalCents };
      rows.set(l.productId, row);
    }
  }
  const combined = (r: CompareRow) => (r.a?.totalCents ?? 0) + (r.b?.totalCents ?? 0);
  return [...rows.values()].sort(
    (x, y) => combined(y) - combined(x) || x.name.localeCompare(y.name),
  );
}

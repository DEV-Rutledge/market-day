import { useLiveQuery } from "dexie-react-hooks";
import { db, type Day } from "../db/db";
import { formatDate } from "../lib/dates";
import { formatCents } from "../lib/money";
import { compareSummaries, summarize, type DaySummary } from "../services/summary";
import { PageTitle } from "./components";
import { href } from "./router";

export function CompareScreen({ a, b }: { a: string; b: string }) {
  const data = useLiveQuery(async () => {
    const products = await db.products.toArray();
    const load = async (id: string) => {
      const day = await db.days.get(id);
      if (!day) return null;
      const sales = await db.sales.where("dayId").equals(id).toArray();
      return { day, summary: summarize(day, sales, products) };
    };
    const [x, y] = await Promise.all([load(a), load(b)]);
    if (!x || !y) return null;
    // Older day on the left.
    return x.day.startedAt <= y.day.startedAt ? [x, y] : [y, x];
  }, [a, b]);

  if (data === undefined) return null;
  if (data === null) {
    return (
      <div>
        <PageTitle>Can't compare</PageTitle>
        <p>One of those days no longer exists.</p>
        <a className="text-primary underline" href={href({ name: "history" })}>
          Back to history
        </a>
      </div>
    );
  }
  const [left, right] = data as [
    { day: Day; summary: DaySummary },
    { day: Day; summary: DaySummary },
  ];
  const rows = compareSummaries(left.summary, right.summary);
  const head = (d: Day) => (
    <>
      <span className="block">{formatDate(d.date)}</span>
      <span className="block truncate font-normal text-muted-foreground">{d.marketName}</span>
    </>
  );
  const cellText = (v: { qty: number; totalCents: number } | null) =>
    v ? `${v.qty} · ${formatCents(v.totalCents)}` : "—";

  return (
    <div className="space-y-4">
      <PageTitle
        aside={
          <a
            className="min-h-11 content-center text-primary underline"
            href={href({ name: "history" })}
          >
            History
          </a>
        }
      >
        Compare days
      </PageTitle>
      <div className="overflow-hidden rounded-2xl bg-card shadow-sm">
        <table className="w-full table-fixed text-left text-base">
          <thead>
            <tr className="bg-muted">
              <th className="w-[34%] p-2 font-medium text-muted-foreground">Product</th>
              <th className="p-2 text-right font-semibold">{head(left.day)}</th>
              <th className="p-2 text-right font-semibold">{head(right.day)}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-border text-lg font-semibold">
              <td className="p-2">Total</td>
              <td className="p-2 text-right">{formatCents(left.summary.totalCents)}</td>
              <td className="p-2 text-right">{formatCents(right.summary.totalCents)}</td>
            </tr>
            <tr className="border-t border-border">
              <td className="p-2">Items</td>
              <td className="p-2 text-right">{left.summary.items}</td>
              <td className="p-2 text-right">{right.summary.items}</td>
            </tr>
            {rows.map((r) => (
              <tr key={r.productId} className="border-t border-border">
                <td className="truncate p-2">{r.name}</td>
                <td className="p-2 text-right">{cellText(r.a)}</td>
                <td className="p-2 text-right">{cellText(r.b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-base text-muted-foreground">Each cell shows items sold · money made.</p>
    </div>
  );
}

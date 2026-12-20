import { useLiveQuery } from "dexie-react-hooks";
import { db, METHODS } from "../db/db";
import { formatDate, formatDuration } from "../lib/dates";
import { formatCents } from "../lib/money";
import { salesCsv, slug, summaryCsv } from "../services/csv";
import { deleteDay } from "../services/days";
import { summarize } from "../services/summary";
import { BackupReminder } from "./BackupReminder";
import { Button, Card, PageTitle, useConfirm } from "./components";
import { saveText } from "./download";
import { go, href } from "./router";

const methodLabel = { cash: "Cash", card: "Card", other: "Other" } as const;

export function DayScreen({ id }: { id: string }) {
  const data = useLiveQuery(async () => {
    const day = await db.days.get(id);
    if (!day) return { day: null } as const;
    const [sales, products] = await Promise.all([
      db.sales.where("dayId").equals(id).sortBy("at"),
      db.products.toArray(),
    ]);
    return { day, sales, summary: summarize(day, sales, products) } as const;
  }, [id]);
  const [confirm, confirmEl] = useConfirm();

  if (!data) return null;
  if (!data.day) {
    return (
      <div>
        <PageTitle>Day not found</PageTitle>
        <a className="text-primary underline" href={href({ name: "history" })}>
          Back to history
        </a>
      </div>
    );
  }
  const { day, sales, summary } = data;
  const fileBase = `market-day-${day.date}-${slug(day.marketName)}`;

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
        {day.endedAt === null ? "Today so far" : "Day summary"}
      </PageTitle>
      <BackupReminder />

      <div className="rounded-2xl bg-charcoal p-5 text-white">
        <div className="text-base text-[#c9c7d1]">
          {formatDate(day.date)}
          {day.marketName ? ` · ${day.marketName}` : ""}
        </div>
        <div className="mt-1 text-5xl font-semibold" data-testid="summary-total">
          {formatCents(summary.totalCents)}
        </div>
        <div className="mt-2 text-base text-[#c9c7d1]">
          {summary.items} items in {summary.salesCount} sales
          {day.endedAt !== null && ` · ${formatDuration(day.endedAt - day.startedAt)}`}
        </div>
      </div>

      {day.endedAt === null && (
        <a
          className="block rounded-xl bg-primary p-4 text-center text-lg font-semibold text-primary-foreground"
          href={href({ name: "sell" })}
        >
          This day is still open. Back to selling
        </a>
      )}

      <Card>
        <h3 className="mb-2 text-xl font-semibold">How people paid</h3>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {METHODS.map((m) => (
            <div key={m} className="rounded-xl bg-muted p-2">
              <dt className="text-base text-muted-foreground">{methodLabel[m]}</dt>
              <dd className="text-lg font-semibold" data-testid={`method-${m}`}>
                {formatCents(summary.byMethod[m])}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card>
        <h3 className="text-xl font-semibold">Products</h3>
        {summary.best && (
          <p className="mb-2 text-muted-foreground">
            Best seller: <span className="font-semibold text-foreground">{summary.best.name}</span>
          </p>
        )}
        {summary.lines.length === 0 ? (
          <p className="text-muted-foreground">No sales recorded.</p>
        ) : (
          <table className="w-full text-left text-base">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2 font-medium">Product</th>
                <th className="py-2 text-right font-medium">Sold</th>
                <th className="py-2 text-right font-medium">Total</th>
                <th className="py-2 text-right font-medium">Left</th>
              </tr>
            </thead>
            <tbody>
              {summary.lines.map((l) => (
                <tr key={l.productId} className="border-t border-border">
                  <td className="py-2 pr-2">{l.name}</td>
                  <td className="py-2 text-right">{l.qty}</td>
                  <td className="py-2 text-right">{formatCents(l.totalCents)}</td>
                  <td
                    className={`py-2 text-right ${l.left !== null && l.left < 0 ? "text-warn" : ""}`}
                  >
                    {l.left ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {day.endedAt !== null && (
        <a
          className="flex min-h-14 items-center justify-between rounded-2xl bg-card px-4 text-lg font-semibold shadow-sm"
          href={href({ name: "bring" })}
        >
          What to bring next time <span aria-hidden>→</span>
        </a>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          variant="secondary"
          onClick={() => saveText(`${fileBase}-sales.csv`, salesCsv([{ day, sales }]), "text/csv")}
        >
          Export sales (CSV)
        </Button>
        <Button
          variant="secondary"
          onClick={() => saveText(`${fileBase}-summary.csv`, summaryCsv(day, summary), "text/csv")}
        >
          Export summary (CSV)
        </Button>
      </div>

      {day.endedAt !== null && (
        <Button
          variant="danger"
          className="w-full"
          onClick={async () => {
            const ok = await confirm({
              title: "Delete this day?",
              body: `${formatDate(day.date)} and its ${summary.salesCount} sales will be removed from this phone.`,
              confirmLabel: "Delete day",
              danger: true,
            });
            if (!ok) return;
            await deleteDay(day.id);
            go({ name: "history" });
          }}
        >
          Delete this day
        </Button>
      )}
      {confirmEl}
    </div>
  );
}

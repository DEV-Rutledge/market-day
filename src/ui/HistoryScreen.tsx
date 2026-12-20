import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db } from "../db/db";
import { formatDate } from "../lib/dates";
import { formatCents } from "../lib/money";
import { BackupReminder } from "./BackupReminder";
import { Button, PageTitle } from "./components";
import { go, href } from "./router";

export function HistoryScreen() {
  const rows = useLiveQuery(async () => {
    const days = (await db.days.orderBy("startedAt").reverse().toArray()).filter(
      (d) => d.endedAt !== null,
    );
    const totals = new Map<string, { cents: number; items: number }>();
    await db.sales.each((s) => {
      const t = totals.get(s.dayId) ?? { cents: 0, items: 0 };
      t.cents += s.qty * s.priceCents;
      t.items += s.qty;
      totals.set(s.dayId, t);
    });
    return days.map((d) => ({ day: d, ...(totals.get(d.id) ?? { cents: 0, items: 0 }) }));
  }, []);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  if (!rows) return null;

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)));

  return (
    <div className="space-y-4">
      <PageTitle
        aside={
          rows.length >= 2 && (
            <Button
              variant="secondary"
              onClick={() => {
                setPicking((v) => !v);
                setPicked([]);
              }}
            >
              {picking ? "Cancel" : "Compare"}
            </Button>
          )
        }
      >
        Past market days
      </PageTitle>
      <BackupReminder />

      {rows.length === 0 && (
        <p className="text-muted-foreground">
          Days you end show up here, with totals you can compare.
        </p>
      )}

      {picking && (
        <p className="text-muted-foreground" aria-live="polite">
          Pick two days to compare. {picked.length}/2 picked.
        </p>
      )}

      <ul className="space-y-2" aria-label="Past market days">
        {rows.map(({ day, cents, items }) => {
          const content = (
            <>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{formatDate(day.date)}</div>
                <div className="truncate text-base text-muted-foreground">
                  {day.marketName || "Market day"} · {items} items
                </div>
              </div>
              <div className="text-xl font-semibold">{formatCents(cents)}</div>
            </>
          );
          return (
            <li key={day.id}>
              {picking ? (
                <label className="flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl bg-card p-3 shadow-sm has-checked:ring-4 has-checked:ring-primary">
                  <input
                    type="checkbox"
                    className="h-6 w-6 accent-primary"
                    checked={picked.includes(day.id)}
                    onChange={() => toggle(day.id)}
                  />
                  {content}
                </label>
              ) : (
                <a
                  href={href({ name: "day", id: day.id })}
                  className="flex min-h-16 items-center gap-3 rounded-2xl bg-card p-3 shadow-sm"
                >
                  {content}
                </a>
              )}
            </li>
          );
        })}
      </ul>

      {picking && (
        <Button
          big
          className="sticky bottom-20 w-full"
          disabled={picked.length !== 2}
          onClick={() => {
            const [a, b] = picked;
            if (a && b) go({ name: "compare", a, b });
          }}
        >
          Compare these two
        </Button>
      )}
    </div>
  );
}

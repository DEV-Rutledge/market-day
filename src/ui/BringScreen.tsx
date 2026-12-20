import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { db } from "../db/db";
import { formatTime } from "../lib/dates";
import { bringList, bringText, marketsWithHistory, type BringLine } from "../services/bring";
import { Button, Card, Field, inputClass, PageTitle } from "./components";
import { saveText } from "./download";

function why({ last }: BringLine): string {
  if (!last) return "No sales here yet";
  if (last.soldOutAt !== null) {
    return `Last time: sold out at ${formatTime(last.soldOutAt)} (brought ${last.brought})`;
  }
  return last.brought
    ? `Last time: sold ${last.sold} of ${last.brought}`
    : `Last time: sold ${last.sold}`;
}

export function BringScreen() {
  const data = useLiveQuery(async () => {
    const [days, sales, products] = await Promise.all([
      db.days.toArray(),
      db.sales.toArray(),
      db.products.toArray(),
    ]);
    return { days, sales, products, markets: marketsWithHistory(days, sales) };
  }, []);
  const [choice, setChoice] = useState<string | null>(null);

  if (!data) return null;
  const { days, sales, products, markets } = data;
  if (markets.length === 0) {
    return (
      <div>
        <PageTitle>What to bring</PageTitle>
        <p className="text-muted-foreground">
          After you end your first market day, this suggests how many of each product to bring next
          time.
        </p>
      </div>
    );
  }
  const market = choice ?? markets[0]!;
  const { lines, daysUsed } = bringList(market, days, sales, products);

  return (
    <div className="space-y-4">
      <PageTitle>What to bring</PageTitle>
      {markets.length > 1 && (
        <Field label="Market">
          <select className={inputClass} value={market} onChange={(e) => setChoice(e.target.value)}>
            {markets.map((m) => (
              <option key={m} value={m}>
                {m || "No name"}
              </option>
            ))}
          </select>
        </Field>
      )}
      <p className="text-muted-foreground">
        {daysUsed === 1
          ? `From your last day at ${market || "the market"}.`
          : `The average of your last ${daysUsed} days at ${market || "the market"}.`}{" "}
        If you sold out, I add a quarter. Weather and season are up to you.
      </p>
      <Card>
        <ul aria-label="What to bring" className="divide-y divide-border">
          {lines.map((l) => (
            <li key={l.productId} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="truncate font-semibold">{l.name}</div>
                <div className="text-base text-muted-foreground">{why(l)}</div>
              </div>
              <div className="shrink-0 text-2xl font-semibold">
                {l.suggest === null ? "—" : l.suggest === 0 ? "Skip?" : l.suggest}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      {lines.some((l) => l.suggest) && (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => saveText("what-to-bring.txt", bringText(market, lines), "text/plain")}
        >
          Save or send this list
        </Button>
      )}
    </div>
  );
}

import { useLiveQuery } from "dexie-react-hooks";
import { useState, type FormEvent } from "react";
import { db, getMeta, METHODS, setMeta, type Day, type Method, type Product } from "../db/db";
import { colorHex } from "../lib/colors";
import { formatCents, formatPrice } from "../lib/money";
import {
  endDay,
  itemCount,
  recordSale,
  remaining,
  startDay,
  todayIso,
  totalCents,
  undoLastSale,
} from "../services/days";
import { Button, Card, Field, inputClass, PageTitle, useConfirm } from "./components";
import { go, href, type Route } from "./router";

const methodLabel: Record<Method, string> = { cash: "Cash", card: "Card", other: "Other" };

export function SellScreen() {
  const data = useLiveQuery(async () => {
    const products = await db.products
      .orderBy("sortOrder")
      .filter((p) => p.active)
      .toArray();
    const day = await db.days.filter((d) => d.endedAt === null).first();
    return { products, day: day ?? null };
  }, []);

  if (!data) return null;
  if (data.products.length === 0 && !data.day) {
    return (
      <div>
        <PageTitle>Ready to sell?</PageTitle>
        <p className="mb-4 text-muted-foreground">
          First add the things you sell. It takes a minute.
        </p>
        <a
          href={href({ name: "products" })}
          className="inline-flex min-h-16 items-center rounded-xl bg-primary px-6 text-xl font-semibold text-primary-foreground"
        >
          Add products
        </a>
      </div>
    );
  }
  if (!data.day) return <StartDay products={data.products} />;
  return <Selling day={data.day} products={data.products} />;
}

function ReadyLink({ route, children }: { route: Route; children: string }) {
  return (
    <a
      href={href(route)}
      className="flex min-h-14 items-center justify-between rounded-2xl bg-card px-4 text-lg font-semibold shadow-sm"
    >
      {children} <span aria-hidden>→</span>
    </a>
  );
}

function StartDay({ products }: { products: Product[] }) {
  const lastMarket = useLiveQuery(() => getMeta("lastMarketName", ""), []);
  const [market, setMarket] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso());
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const marketValue = market ?? lastMarket ?? "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed: Record<string, number | null> = {};
    for (const p of products) {
      const raw = (counts[p.id] ?? "").trim();
      if (raw === "") continue;
      if (!/^\d{1,6}$/.test(raw)) {
        setError(`Starting count for ${p.name} should be a whole number`);
        return;
      }
      parsed[p.id] = Number(raw);
    }
    try {
      await startDay({ marketName: marketValue, date, startCounts: parsed });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the day");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <PageTitle>Start a market day</PageTitle>
      <nav aria-label="Get ready" className="grid gap-3 sm:grid-cols-2">
        <ReadyLink route={{ name: "bring" }}>What to bring</ReadyLink>
        <ReadyLink route={{ name: "post" }}>Make a post</ReadyLink>
      </nav>
      <Card className="space-y-3">
        <Field label="Market" hint="Optional. Helps you compare markets later.">
          <input
            className={inputClass}
            value={marketValue}
            onChange={(e) => setMarket(e.target.value)}
            maxLength={60}
            placeholder="Downtown Saturday Market"
          />
        </Field>
        <Field label="Date">
          <input
            type="date"
            className={inputClass}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
      </Card>
      <Card>
        <h3 className="text-xl font-semibold">What did you bring?</h3>
        <p className="mb-3 text-muted-foreground">
          Optional. Fill in a count to see what's left as you sell.
        </p>
        <ul className="space-y-2">
          {products.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              <span
                aria-hidden
                className="h-8 w-8 shrink-0 rounded-md"
                style={{ background: colorHex(p.color) }}
              />
              <label htmlFor={`count-${p.id}`} className="min-w-0 flex-1 truncate">
                {p.name}
              </label>
              <input
                id={`count-${p.id}`}
                className={`${inputClass} max-w-24 shrink-0 text-right`}
                inputMode="numeric"
                placeholder="—"
                value={counts[p.id] ?? ""}
                onChange={(e) => setCounts((c) => ({ ...c, [p.id]: e.target.value }))}
                aria-label={`Starting count for ${p.name}`}
              />
            </li>
          ))}
        </ul>
      </Card>
      {error && (
        <p role="alert" className="font-medium text-warn">
          {error}
        </p>
      )}
      <Button type="submit" big className="w-full">
        Start selling
      </Button>
    </form>
  );
}

function Selling({ day, products }: { day: Day; products: Product[] }) {
  const sales = useLiveQuery(() => db.sales.where("dayId").equals(day.id).sortBy("at"), [day.id]);
  const savedMethod = useLiveQuery(() => getMeta<Method>("lastMethod", "cash"), []);
  const [methodState, setMethodState] = useState<Method | null>(null);
  const [qty, setQty] = useState(1);
  const [announce, setAnnounce] = useState("");
  const [confirm, confirmEl] = useConfirm();
  const method = methodState ?? savedMethod ?? "cash";

  if (!sales) return null;
  const last = sales.at(-1);

  function chooseMethod(m: Method) {
    setMethodState(m);
    void setMeta("lastMethod", m);
  }

  async function sell(p: Product) {
    const sale = await recordSale(day.id, p.id, method, qty);
    navigator.vibrate?.(15);
    setAnnounce(`Sold ${sale.qty} ${sale.productName}, ${methodLabel[sale.method]}`);
    setQty(1);
  }

  async function undo() {
    const s = await undoLastSale(day.id);
    if (s) setAnnounce(`Removed ${s.qty} ${s.productName}`);
  }

  async function finish() {
    const ok = await confirm({
      title: "End this market day?",
      body: "You'll see your summary. Sales can't be added to this day after it ends.",
      confirmLabel: "End day",
    });
    if (!ok) return;
    await endDay(day.id);
    go({ name: "day", id: day.id });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3 rounded-2xl bg-charcoal p-4 text-white">
        <div className="min-w-0">
          <div className="truncate text-base text-[#c9c7d1]">{day.marketName || "Market day"}</div>
          <div className="text-4xl font-semibold" data-testid="day-total">
            {formatCents(totalCents(sales))}
          </div>
        </div>
        <div className="text-right text-base text-[#c9c7d1]">
          <span data-testid="day-items">{itemCount(sales)}</span> items
        </div>
      </div>

      <div role="radiogroup" aria-label="Payment" className="grid grid-cols-3 gap-2">
        {METHODS.map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={method === m}
            onClick={() => chooseMethod(m)}
            className={`min-h-14 rounded-xl border-2 text-lg font-semibold ${
              method === m
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground"
            }`}
          >
            {methodLabel[m]}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-xl bg-card px-3 py-1">
        <span className="font-medium" id="qty-label">
          Quantity for next tap
        </span>
        <div className="flex items-center gap-1" role="group" aria-labelledby="qty-label">
          <button
            className="h-12 w-12 rounded-lg text-2xl font-semibold disabled:opacity-30"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1}
            aria-label="Less"
          >
            −
          </button>
          <output className="w-10 text-center text-2xl font-semibold" aria-live="polite">
            {qty}
          </output>
          <button
            className="h-12 w-12 rounded-lg text-2xl font-semibold"
            onClick={() => setQty((q) => Math.min(99, q + 1))}
            aria-label="More"
          >
            +
          </button>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Tap to sell">
        {products.map((p) => {
          const left = remaining(day, sales, p.id);
          const out = left !== null && left <= 0;
          return (
            <li key={p.id}>
              <button
                onClick={() => sell(p)}
                aria-label={`Sell ${p.name}, ${formatPrice(p.priceCents)}${
                  left === null ? "" : `, ${left} left`
                }`}
                className={`flex min-h-28 w-full flex-col justify-between rounded-2xl p-3 text-left text-charcoal shadow-sm transition-transform active:scale-95 ${
                  out ? "ring-4 ring-warn" : ""
                }`}
                style={{ background: colorHex(p.color) }}
              >
                <span className="line-clamp-2 text-xl leading-tight font-semibold">{p.name}</span>
                <span className="flex items-end justify-between gap-2">
                  <span className="text-lg font-medium">{formatPrice(p.priceCents)}</span>
                  {left !== null && (
                    <span
                      className={`rounded-md px-1.5 text-base font-semibold ${
                        out ? "bg-warn text-white" : "bg-white/70"
                      }`}
                    >
                      {left === 0 ? "Sold out" : left < 0 ? `${left} over` : `${left} left`}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
        <div className="min-w-0 flex-1 text-base" data-testid="last-sale">
          {last ? (
            <>
              <span className="text-muted-foreground">Last: </span>
              <span className="font-semibold">
                {last.qty > 1 ? `${last.qty} × ` : ""}
                {last.productName}
              </span>{" "}
              {formatCents(last.qty * last.priceCents)} · {methodLabel[last.method]}
            </>
          ) : (
            <span className="text-muted-foreground">Tap a product to record a sale.</span>
          )}
        </div>
        <Button variant="secondary" onClick={undo} disabled={!last}>
          Undo
        </Button>
      </div>

      <Button variant="secondary" big className="w-full" onClick={finish}>
        End day
      </Button>
      <ReadyLink route={{ name: "post" }}>Make a post</ReadyLink>

      <p className="sr-only" aria-live="assertive">
        {announce}
      </p>
      {confirmEl}
    </div>
  );
}

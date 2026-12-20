import type { Day, Sale } from "../db/db";
import { time24 } from "../lib/dates";
import type { DaySummary } from "./summary";

/** One CSV cell. Text that a spreadsheet would run as a formula gets a leading apostrophe. */
function cell(v: string | number): string {
  if (typeof v === "number") return String(v);
  let s = v;
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

function row(values: (string | number)[]): string {
  return values.map(cell).join(",");
}

const dollars = (cents: number) => (cents / 100).toFixed(2);

export function salesCsv(entries: { day: Day; sales: Sale[] }[]): string {
  const lines = [
    row(["date", "market", "time", "product", "qty", "unit_price", "total", "method"]),
  ];
  for (const { day, sales } of entries) {
    for (const s of sales) {
      lines.push(
        row([
          day.date,
          day.marketName,
          time24(s.at),
          s.productName,
          s.qty,
          dollars(s.priceCents),
          dollars(s.qty * s.priceCents),
          s.method,
        ]),
      );
    }
  }
  return lines.join("\r\n") + "\r\n";
}

export function summaryCsv(day: Day, summary: DaySummary): string {
  const lines = [row(["date", "market", "product", "sold", "total", "start", "left"])];
  for (const l of summary.lines) {
    lines.push(
      row([
        day.date,
        day.marketName,
        l.name,
        l.qty,
        dollars(l.totalCents),
        l.start ?? "",
        l.left ?? "",
      ]),
    );
  }
  lines.push(
    row([day.date, day.marketName, "TOTAL", summary.items, dollars(summary.totalCents), "", ""]),
  );
  for (const [method, cents] of Object.entries(summary.byMethod)) {
    lines.push(row([day.date, day.marketName, `TOTAL ${method}`, "", dollars(cents), "", ""]));
  }
  return lines.join("\r\n") + "\r\n";
}

export function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "market"
  );
}

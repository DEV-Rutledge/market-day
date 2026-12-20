/** All money is integer cents. These helpers are the only place dollars appear. */

export const MAX_PRICE_CENTS = 1_000_000; // $10,000

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** "$8.50", or "-$3.00". */
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

/** Like formatCents but drops ".00" for whole dollars: "$8", "$8.50". */
export function formatPrice(cents: number): string {
  return cents % 100 === 0 ? formatCents(cents).replace(/\.00$/, "") : formatCents(cents);
}

/** Parses what a person types ("8", "8.5", "$8.50", "1,200") into cents, or null if it isn't a valid price. */
export function parsePriceToCents(input: string): number | null {
  const cleaned = input.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned) && !/^\.\d{1,2}$/.test(cleaned)) return null;
  const [whole = "0", frac = ""] = cleaned.split(".");
  const cents = Number(whole || "0") * 100 + Number(frac.padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(cents) || cents > MAX_PRICE_CENTS) return null;
  return cents;
}

/** Cents as an editable string: 850 -> "8.50", 800 -> "8". */
export function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

import { useLiveQuery } from "dexie-react-hooks";
import { useState, type FormEvent, type ReactNode } from "react";
import { db, type Product } from "../db/db";
import { colorHex, PRODUCT_COLORS } from "../lib/colors";
import { centsToInput, formatPrice, parsePriceToCents } from "../lib/money";
import { productInput } from "../lib/schema";
import { requestPersistentStorage } from "../pwa/storage";
import { addProduct, moveProduct, setArchived, updateProduct } from "../services/products";
import { Button, Card, Field, inputClass, PageTitle } from "./components";

export function ProductsScreen({ afterList }: { afterList?: ReactNode }) {
  const all = useLiveQuery(() => db.products.orderBy("sortOrder").toArray(), []);
  const [editing, setEditing] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);

  if (!all) return null;
  const active = all.filter((p) => p.active);
  const hidden = all.filter((p) => !p.active);

  return (
    <div className="space-y-4">
      <PageTitle>Your products</PageTitle>

      {active.length === 0 && (
        <p className="text-muted-foreground">
          Add what you sell. A name and a price is all it needs. You can add starting counts when
          you start a market day.
        </p>
      )}

      {active.length > 0 && (
        <ul className="space-y-2" aria-label="Products">
          {active.map((p, i) =>
            editing === p.id ? (
              <li key={p.id}>
                <Card>
                  <ProductForm
                    product={p}
                    onDone={() => setEditing(null)}
                    submitLabel="Save"
                    onCancel={() => setEditing(null)}
                  />
                </Card>
              </li>
            ) : (
              <li key={p.id}>
                <ProductRow
                  product={p}
                  first={i === 0}
                  last={i === active.length - 1}
                  onEdit={() => setEditing(p.id)}
                />
              </li>
            ),
          )}
        </ul>
      )}

      {afterList}

      <Card>
        <h3 className="mb-3 text-xl font-semibold">Add a product</h3>
        <ProductForm
          submitLabel="Add product"
          key={all.length}
          defaultColor={PRODUCT_COLORS[all.length % PRODUCT_COLORS.length]!.id}
        />
      </Card>

      {hidden.length > 0 && (
        <div>
          <Button
            variant="ghost"
            onClick={() => setShowHidden((v) => !v)}
            aria-expanded={showHidden}
          >
            {showHidden ? "Hide" : "Show"} hidden products ({hidden.length})
          </Button>
          {showHidden && (
            <ul className="mt-2 space-y-2" aria-label="Hidden products">
              {hidden.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-muted p-3"
                >
                  <span>
                    {p.name} · {formatPrice(p.priceCents)}
                  </span>
                  <Button variant="secondary" onClick={() => setArchived(p.id, false)}>
                    Restore
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function ProductRow({
  product: p,
  first,
  last,
  onEdit,
}: {
  product: Product;
  first: boolean;
  last: boolean;
  onEdit: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm">
      <span
        aria-hidden
        className="h-10 w-10 shrink-0 rounded-lg"
        style={{ background: colorHex(p.color) }}
      />
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{p.name}</div>
        <div className="text-muted-foreground">{formatPrice(p.priceCents)}</div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          className="h-12 w-11 rounded-lg text-xl disabled:opacity-30"
          aria-label={`Move ${p.name} up`}
          disabled={first}
          onClick={() => moveProduct(p.id, -1)}
        >
          ↑
        </button>
        <button
          className="h-12 w-11 rounded-lg text-xl disabled:opacity-30"
          aria-label={`Move ${p.name} down`}
          disabled={last}
          onClick={() => moveProduct(p.id, 1)}
        >
          ↓
        </button>
        <Button variant="secondary" onClick={onEdit} aria-label={`Edit ${p.name}`}>
          Edit
        </Button>
      </div>
    </div>
  );
}

function ProductForm({
  product,
  submitLabel,
  onDone,
  onCancel,
  defaultColor,
}: {
  product?: Product;
  defaultColor?: string;
  submitLabel: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product ? centsToInput(product.priceCents) : "");
  const [color, setColor] = useState<string>(
    product?.color ?? defaultColor ?? PRODUCT_COLORS[0].id,
  );
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});
  const idBase = product?.id ?? "new";

  async function submit(e: FormEvent) {
    e.preventDefault();
    const priceCents = parsePriceToCents(price);
    const parsed = productInput.safeParse({ name, priceCents: priceCents ?? -1, color });
    const next: typeof errors = {};
    if (priceCents === null) next.price = "Enter a price like 8 or 8.50";
    if (!parsed.success) {
      const nameIssue = parsed.error.issues.find((i) => i.path[0] === "name");
      if (nameIssue) next.name = nameIssue.message;
    }
    setErrors(next);
    if (next.name || next.price || !parsed.success) return;

    if (product) {
      await updateProduct(product.id, parsed.data);
    } else {
      await addProduct(parsed.data);
      void requestPersistentStorage();
      setName("");
      setPrice("");
    }
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <Field label="Name" error={errors.name}>
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="off"
          placeholder="Sourdough loaf"
        />
      </Field>
      <Field label="Price" error={errors.price}>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-lg text-muted-foreground">
            $
          </span>
          <input
            className={`${inputClass} pl-7`}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            inputMode="decimal"
            autoComplete="off"
            placeholder="8.00"
          />
        </div>
      </Field>
      <fieldset>
        <legend className="mb-1 font-medium">Color</legend>
        <div className="flex flex-wrap gap-2">
          {PRODUCT_COLORS.map((c) => (
            <label key={c.id} className="cursor-pointer">
              <input
                type="radio"
                name={`color-${idBase}`}
                value={c.id}
                checked={color === c.id}
                onChange={() => setColor(c.id)}
                className="peer sr-only"
              />
              <span
                className="block h-11 w-11 rounded-lg border-2 border-transparent peer-checked:border-charcoal peer-checked:ring-2 peer-checked:ring-charcoal peer-focus-visible:outline-3 peer-focus-visible:outline-ring"
                style={{ background: c.hex }}
                title={c.label}
              />
              <span className="sr-only">{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit">{submitLabel}</Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {product && (
          <Button
            variant="danger"
            onClick={async () => {
              await setArchived(product.id, true);
              onDone?.();
            }}
          >
            Hide
          </Button>
        )}
      </div>
    </form>
  );
}

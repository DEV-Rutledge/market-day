import { db, newId, type Product } from "../db/db";
import { productInput, type ProductInput } from "../lib/schema";

export async function listProducts(includeArchived = false): Promise<Product[]> {
  const all = await db.products.orderBy("sortOrder").toArray();
  return includeArchived ? all : all.filter((p) => p.active);
}

export async function addProduct(input: ProductInput): Promise<Product> {
  const valid = productInput.parse(input);
  const last = await db.products.orderBy("sortOrder").last();
  const product: Product = {
    id: newId(),
    ...valid,
    active: true,
    sortOrder: (last?.sortOrder ?? 0) + 1,
    createdAt: Date.now(),
  };
  await db.products.add(product);
  return product;
}

export async function updateProduct(id: string, input: ProductInput): Promise<void> {
  const valid = productInput.parse(input);
  const updated = await db.products.update(id, valid);
  if (!updated) throw new Error("That product no longer exists");
}

export async function setArchived(id: string, archived: boolean): Promise<void> {
  await db.products.update(id, { active: !archived });
}

/** Swaps a product with its active neighbour above (-1) or below (+1). */
export async function moveProduct(id: string, direction: -1 | 1): Promise<void> {
  await db.transaction("rw", db.products, async () => {
    const list = await listProducts();
    const i = list.findIndex((p) => p.id === id);
    const j = i + direction;
    const a = list[i];
    const b = list[j];
    if (!a || !b) return;
    await db.products.update(a.id, { sortOrder: b.sortOrder });
    await db.products.update(b.id, { sortOrder: a.sortOrder });
  });
}

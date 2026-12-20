import { describe, expect, it } from "vitest";
import {
  addProduct,
  listProducts,
  moveProduct,
  setArchived,
  updateProduct,
} from "../../src/services/products";

describe("products", () => {
  it("adds products in order", async () => {
    await addProduct({ name: "Sourdough", priceCents: 800, color: "peach" });
    await addProduct({ name: "Honey", priceCents: 1200, color: "sun" });
    expect((await listProducts()).map((p) => p.name)).toEqual(["Sourdough", "Honey"]);
  });

  it("trims names and rejects bad input", async () => {
    const p = await addProduct({ name: "  Jam  ", priceCents: 700, color: "rose" });
    expect(p.name).toBe("Jam");
    await expect(addProduct({ name: " ", priceCents: 100, color: "rose" })).rejects.toThrow();
    await expect(addProduct({ name: "x", priceCents: -1, color: "rose" })).rejects.toThrow();
    await expect(addProduct({ name: "x", priceCents: 100, color: "neon" })).rejects.toThrow();
  });

  it("edits, archives and restores", async () => {
    const p = await addProduct({ name: "Jam", priceCents: 700, color: "rose" });
    await updateProduct(p.id, { name: "Strawberry jam", priceCents: 750, color: "rose" });
    await setArchived(p.id, true);
    expect(await listProducts()).toHaveLength(0);
    const all = await listProducts(true);
    expect(all[0]).toMatchObject({ name: "Strawberry jam", priceCents: 750, active: false });
    await setArchived(p.id, false);
    expect(await listProducts()).toHaveLength(1);
  });

  it("reorders", async () => {
    await addProduct({ name: "A", priceCents: 100, color: "sky" });
    const b = await addProduct({ name: "B", priceCents: 100, color: "sky" });
    await moveProduct(b.id, -1);
    expect((await listProducts()).map((p) => p.name)).toEqual(["B", "A"]);
    await moveProduct(b.id, -1); // already first: no change
    expect((await listProducts()).map((p) => p.name)).toEqual(["B", "A"]);
  });
});

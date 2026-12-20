import { describe, expect, it } from "vitest";
import type { Day, Product, Sale } from "../../src/db/db";
import { availableToday, caption, pictureItems } from "../../src/services/post";

const p = (id: string, active = true): Product => ({
  id,
  name: id,
  priceCents: 850,
  color: "sun",
  active,
  sortOrder: 1,
  createdAt: 0,
});

describe("caption", () => {
  it("has the headline, market, prices and note", () => {
    expect(
      caption({ headline: "Fresh today", market: "Downtown", note: "8 to 1" }, [
        p("Bread"),
        { name: "Jam", priceCents: 700 },
      ]),
    ).toBe("Fresh today at Downtown\n\n• Bread $8.50\n• Jam $7\n\n8 to 1");
  });

  it("doesn't double the at", () => {
    const at = (market: string) => caption({ headline: "Fresh today", market, note: "" }, []);
    expect(at("At home")).toBe("Fresh today at home");
    expect(at("Atlanta Market")).toBe("Fresh today at Atlanta Market");
  });

  it("works with nothing filled in", () => {
    expect(caption({ headline: " ", market: "", note: "" }, [])).toBe("Fresh today");
  });
});

it("leaves out hidden and sold-out products", () => {
  const day = { id: "d", startCounts: { Bread: 2, Jam: 2 } } as unknown as Day;
  const sales = [{ productId: "Bread", qty: 2 }] as Sale[];
  const all = [p("Bread"), p("Jam"), p("Eggs"), p("Old", false)];
  expect(availableToday(all, day, sales).map((x) => x.id)).toEqual(["Jam", "Eggs"]);
  expect(availableToday(all, null, []).map((x) => x.id)).toEqual(["Bread", "Jam", "Eggs"]);
});

it("caps the picture at 10 items and counts the rest", () => {
  expect(pictureItems(Array.from({ length: 10 })).more).toBe(0);
  const r = pictureItems(Array.from({ length: 13 }));
  expect([r.shown.length, r.more]).toEqual([10, 3]);
});

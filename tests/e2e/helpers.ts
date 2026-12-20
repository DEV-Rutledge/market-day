import { expect, type Page } from "@playwright/test";

export async function addProduct(page: Page, name: string, price: string) {
  await page.goto("/#/products");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Price").fill(price);
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("list", { name: "Products" })).toContainText(name);
}

export async function startDay(page: Page, market: string, counts: Record<string, string>) {
  await page.goto("/#/sell");
  await page.getByLabel("Market").fill(market);
  for (const [name, n] of Object.entries(counts)) {
    await page.getByLabel(`Starting count for ${name}`).fill(n);
  }
  await page.getByRole("button", { name: "Start selling" }).click();
  await expect(page.getByTestId("day-total")).toHaveText("$0.00");
}

export function sellButton(page: Page, name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return page.getByRole("button", { name: new RegExp(`^Sell ${escaped},`) });
}

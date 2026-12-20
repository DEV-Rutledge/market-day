import { expect, test } from "@playwright/test";
import { addProduct, sellButton, startDay } from "./helpers";

test("sell, track what's left, undo, and survive a reload", async ({ page }) => {
  await addProduct(page, "Sourdough", "8");
  await addProduct(page, "Honey", "12");
  await startDay(page, "Downtown", { Sourdough: "2" });

  await sellButton(page, "Sourdough").click();
  await expect(sellButton(page, "Sourdough")).toHaveAccessibleName("Sell Sourdough, $8, 1 left");

  await page.getByRole("radio", { name: "Card" }).click();
  await page.getByRole("button", { name: "More" }).click();
  await sellButton(page, "Honey").click();
  await expect(page.getByTestId("day-total")).toHaveText("$32.00");
  await expect(page.getByTestId("day-items")).toHaveText("3");
  await expect(page.getByTestId("last-sale")).toContainText("2 × Honey $24.00 · Card");

  await page.reload();
  await expect(page.getByTestId("day-total")).toHaveText("$32.00");
  await expect(page.getByRole("radio", { name: "Card" })).toHaveAttribute("aria-checked", "true");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("day-total")).toHaveText("$8.00");

  await sellButton(page, "Sourdough").click();
  await expect(sellButton(page, "Sourdough")).toContainText("Sold out");
});

test("sell screen asks for products first", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Add products" })).toBeVisible();
});

import { expect, test } from "@playwright/test";

test("add, edit, hide and restore a product", async ({ page }) => {
  await page.goto("/#/products");
  await page.getByLabel("Name").fill("Sourdough");
  await page.getByLabel("Price").fill("8");
  await page.getByRole("button", { name: "Add product" }).click();

  const list = page.getByRole("list", { name: "Products" });
  await expect(list).toContainText("Sourdough");
  await expect(list).toContainText("$8");

  await page.getByRole("button", { name: "Edit Sourdough" }).click();
  await list.getByLabel("Price").fill("8.50");
  await list.getByRole("button", { name: "Save" }).click();
  await expect(list).toContainText("$8.50");

  await page.getByRole("button", { name: "Edit Sourdough" }).click();
  await list.getByRole("button", { name: "Hide" }).click();
  await expect(page.getByRole("list", { name: "Products" })).toHaveCount(0);

  await page.getByRole("button", { name: /Show hidden products/ }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("list", { name: "Products" })).toContainText("Sourdough");
});

test("rejects a bad price", async ({ page }) => {
  await page.goto("/#/products");
  await page.getByLabel("Name").fill("Honey");
  await page.getByLabel("Price").fill("abc");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("alert")).toHaveText("Enter a price like 8 or 8.50");
});

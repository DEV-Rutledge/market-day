import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { addProduct, sellButton, startDay } from "./helpers";

async function sellADay(page: import("@playwright/test").Page, market: string, honeyTaps: number) {
  await startDay(page, market, { Sourdough: "5" });
  await sellButton(page, "Sourdough").click();
  await page.getByRole("radio", { name: "Card" }).click();
  for (let i = 0; i < honeyTaps; i++) await sellButton(page, "Honey").click();
  await page.getByRole("radio", { name: "Cash" }).click();
  await page.getByRole("button", { name: "End day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End day" }).click();
  await expect(page.getByRole("heading", { name: "Day summary" })).toBeVisible();
}

test("end a day, see the summary, export CSV, compare days", async ({ page }) => {
  await addProduct(page, "Sourdough", "8");
  await addProduct(page, "Honey", "12");

  await sellADay(page, "Downtown", 2);
  await expect(page.getByTestId("summary-total")).toHaveText("$32.00");
  await expect(page.getByTestId("method-cash")).toHaveText("$8.00");
  await expect(page.getByTestId("method-card")).toHaveText("$24.00");
  await expect(page.getByText("Best seller: Honey")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export sales (CSV)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^market-day-\d{4}-\d{2}-\d{2}-downtown-sales\.csv$/);
  const csv = await readFile((await file.path())!, "utf8");
  expect(csv).toContain("Honey,1,12.00,12.00,card");

  await sellADay(page, "Riverside", 1);
  await page.getByRole("link", { name: "History" }).first().click();
  await expect(page.getByRole("list", { name: "Past market days" }).getByRole("link")).toHaveCount(
    2,
  );

  await page.getByRole("button", { name: "Compare" }).click();
  for (const cb of await page.getByRole("checkbox").all()) await cb.check();
  await page.getByRole("button", { name: "Compare these two" }).click();
  await expect(page.getByRole("heading", { name: "Compare days" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Total/ })).toContainText("$32.00");
  await expect(page.getByRole("row", { name: /Total/ })).toContainText("$20.00");
});

test("backup and restore", async ({ page }) => {
  await addProduct(page, "Jam", "7");
  await page.goto("/#/settings");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save backup" }).click();
  const backupPath = (await (await download).path())!;
  await expect(page.getByTestId("last-backup")).not.toHaveText("never");

  await page.getByRole("button", { name: "Erase everything" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Erase" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes, erase everything" }).click();
  await expect(page.getByRole("status")).toHaveText("Everything was erased.");

  await page.getByLabel("Backup file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"app":"nope"}'),
  });
  await expect(page.getByRole("alert")).toContainText("isn't a Market Day backup");

  await page.getByLabel("Backup file").setInputFiles(backupPath);
  await page.getByRole("dialog").getByRole("button", { name: "Restore backup" }).click();
  await expect(page.getByRole("status")).toHaveText("Backup restored.");
  await page.goto("/#/products");
  await expect(page.getByRole("list", { name: "Products" })).toContainText("Jam");
});

import { expect, test } from "@playwright/test";
import { addProduct, sellButton, startDay } from "./helpers";

test("works with no signal after the first visit", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Market Day" })).toBeVisible();

  await addProduct(page, "Tamales", "15");
  await startDay(page, "County Fair", {});
  await sellButton(page, "Tamales").click();
  await expect(page.getByTestId("day-total")).toHaveText("$15.00");
  await page.getByRole("button", { name: "End day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End day" }).click();
  await expect(page.getByTestId("summary-total")).toHaveText("$15.00");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export sales (CSV)" }).click();
  expect((await download).suggestedFilename()).toContain("county-fair");
});

test("never talks to another website", async ({ page, context }) => {
  const origin = new URL(test.info().project.use.baseURL ?? "http://localhost:4173").origin;
  const foreign: string[] = [];
  context.on("request", (r) => {
    const url = r.url();
    if (url.startsWith("data:") || url.startsWith("blob:")) return;
    if (new URL(url).origin !== origin) foreign.push(url);
  });

  await addProduct(page, "Eggs", "6");
  await startDay(page, "Downtown", { Eggs: "12" });
  await sellButton(page, "Eggs").click();
  await page.getByRole("button", { name: "End day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End day" }).click();
  for (const tab of ["History", "Settings", "Products", "Sell"]) {
    await page.getByRole("navigation").getByRole("link", { name: tab }).click();
  }
  await page.goto("/#/install");
  expect(foreign).toEqual([]);
});

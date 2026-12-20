import { expect, test } from "@playwright/test";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1";

test.describe("iPhone", () => {
  test.use({ userAgent: IPHONE_SAFARI });
  test("shows Add to Home Screen steps for Safari", async ({ page }) => {
    await page.goto("/#/install");
    const steps = page.getByRole("list", { name: "How to add Market Day to your home screen" });
    await expect(steps).toContainText("Tap the Share button");
    await expect(steps).toContainText("bottom of Safari");
    await expect(steps).toContainText("Add to Home Screen");
  });
});

test.describe("iPhone Chrome", () => {
  test.use({ userAgent: IPHONE_CHROME });
  test("points to the right Share button", async ({ page }) => {
    await page.goto("/#/install");
    await expect(page.getByText("In Chrome it's at the top right")).toBeVisible();
  });
});

test("Android: one-tap install button, shown after the first product", async ({ page }) => {
  await page.goto("/#/products");
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt") as Event & Record<string, unknown>;
    e.prompt = async () => {
      (window as unknown as Record<string, boolean>).__prompted = true;
    };
    e.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(e);
  });
  await expect(page.getByRole("button", { name: "Install Market Day" })).toHaveCount(0);

  await page.getByLabel("Name").fill("Honey");
  await page.getByLabel("Price").fill("12");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByRole("button", { name: "Install Market Day" }).click();
  expect(await page.evaluate(() => (window as unknown as Record<string, boolean>).__prompted)).toBe(
    true,
  );
});

test("install card can be dismissed", async ({ page }) => {
  await page.goto("/#/products");
  await page.getByLabel("Name").fill("Honey");
  await page.getByLabel("Price").fill("12");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByRole("heading", { name: "Put Market Day on your phone" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("heading", { name: "Put Market Day on your phone" })).toHaveCount(0);
  await page.goto("/#/install");
  await expect(page.getByRole("heading", { name: "Put Market Day on your phone" })).toBeVisible();
});

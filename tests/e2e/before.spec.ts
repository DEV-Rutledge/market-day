import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { addProduct, sellButton, startDay } from "./helpers";

async function endDay(page: Page) {
  await page.getByRole("button", { name: "End day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End day" }).click();
  await expect(page.getByRole("heading", { name: "Day summary" })).toBeVisible();
}

const pixel = (page: Page, x: number, y: number) =>
  page
    .getByTestId("post-picture")
    .evaluate(
      (c, [px, py]) => [
        ...(c as HTMLCanvasElement).getContext("2d")!.getImageData(px!, py!, 1, 1).data,
      ],
      [x, y],
    );

test("what to bring comes from past days at that market", async ({ page }) => {
  await addProduct(page, "Bread", "8");
  await addProduct(page, "Jam", "7");
  await page.goto("/#/bring");
  await expect(page.getByText("After you end your first market day")).toBeVisible();

  await startDay(page, "Downtown", { Bread: "2" });
  await sellButton(page, "Bread").click();
  await sellButton(page, "Bread").click();
  await endDay(page);
  await page.getByRole("link", { name: "What to bring next time" }).click();

  const rows = page.getByRole("list", { name: "What to bring" }).getByRole("listitem");
  await expect(rows.nth(0)).toContainText(/sold out at .* \(brought 2\)/);
  await expect(rows.nth(0)).toContainText("3");
  await expect(rows.nth(1)).toContainText("No sales here yet");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save or send this list" }).click();
  expect(await readFile((await (await download).path())!, "utf8")).toBe(
    "Bring to Downtown:\n3 × Bread",
  );
});

test("makes a post with no signal, without sold-out products, and sends nothing", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  const foreign: string[] = [];
  context.on("request", (r) => {
    if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).hostname !== "localhost")
      foreign.push(r.url());
  });

  await addProduct(page, "Bread", "8");
  await addProduct(page, "Jam", "7");
  await startDay(page, "Downtown", { Bread: "1" });
  await sellButton(page, "Bread").click();
  await page.getByRole("link", { name: "Make a post" }).click();

  await expect(page.getByRole("checkbox", { name: /Bread/ })).not.toBeChecked();
  await expect(page.getByLabel("Words")).toHaveValue("Fresh today at Downtown\n\n• Jam $7");
  await page.getByLabel("When, or a note").fill("8 to 1");
  await expect(page.getByLabel("Words")).toHaveValue(/8 to 1$/);

  // A red photo shows up at the top of the picture; a text file is refused.
  const red = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 50;
    const x = c.getContext("2d")!;
    x.fillStyle = "#ff0000";
    x.fillRect(0, 0, 50, 50);
    return c.toDataURL("image/png").split(",")[1]!;
  });
  await page.getByLabel("Add photos").setInputFiles({
    name: "red.png",
    mimeType: "image/png",
    buffer: Buffer.from(red, "base64"),
  });
  await expect.poll(() => pixel(page, 540, 300)).toEqual([255, 0, 0, 255]);
  await page.getByLabel("Add photos").setInputFiles({
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a photo"),
  });
  await expect(page.getByRole("alert")).toContainText("isn't a photo");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save picture" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^fresh-today-.*\.png$/);
  const png = await readFile((await file.path())!);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
  expect(foreign).toEqual([]);
});

test("product names show next to the count boxes", async ({ page }) => {
  await addProduct(page, "Sourdough loaf", "8");
  await page.goto("/#/sell");
  const name = page.locator("label", { hasText: "Sourdough loaf" });
  expect((await name.boundingBox())!.width).toBeGreaterThan(120);
});

test("saving the note doesn't switch the buttons off", async ({ page }) => {
  await addProduct(page, "Jam", "7");
  await page.goto("/#/post");
  await page.getByLabel("When, or a note").fill("8 to 1");
  const save = page.getByRole("button", { name: "Save picture" });
  await expect(save).toBeEnabled();
  await save.evaluate((b) => {
    new MutationObserver(() => (b.dataset.flickered = "yes")).observe(b, {
      attributeFilter: ["disabled"],
    });
  });
  await page.getByLabel("When, or a note").blur();
  await page.waitForTimeout(400);
  expect(await save.getAttribute("data-flickered")).toBeNull();
});

test("Share hands the picture and the words to the phone", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async (d) => {
      (window as unknown as { shared: unknown }).shared = {
        text: d?.text,
        type: d?.files?.[0]?.type,
        tap: navigator.userActivation.isActive,
      };
    };
  });
  await addProduct(page, "Jam", "7");
  await page.goto("/#/post");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared: unknown }).shared))
    .toEqual({ text: "Fresh today\n\n• Jam $7", type: "image/png", tap: true });
});

test("a post with a full table fits", async ({ page }, info) => {
  test.setTimeout(60_000);
  const shots = !!process.env.SCREENSHOTS;
  const w = info.project.name === "phone" ? 390 : 1280;
  const names = ["Sourdough loaf", "Wildflower honey", "Strawberry jam", "Eggs (dozen)"];
  const more = ["Microgreens", "Tamales (6)", "Goat milk soap", "Pecan pie", "Salsa verde"];
  for (const n of [...names, ...more, "Cinnamon rolls (pan)", "Beef jerky", "Cut flowers"])
    await addProduct(page, n, "8.50");
  await startDay(page, "Downtown Saturday Market", { "Sourdough loaf": "3", "Eggs (dozen)": "10" });
  for (const n of ["Sourdough loaf", "Sourdough loaf", "Sourdough loaf", "Eggs (dozen)"])
    await sellButton(page, n).click();
  await endDay(page);

  for (const r of ["bring", "post", "sell"]) {
    await page.goto(`/#/${r}`);
    await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(over, `${r} scrolls sideways`).toBe(0);
    const small = await page
      .locator("main a, main button, main select, main label:has(input[type=checkbox])")
      .evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44).length);
    expect(small, `${r} has small tap targets`).toBe(0);
    if (r === "post") {
      await page.getByLabel("When, or a note").fill("8 to 1, by the fountain");
      const before = page.waitForEvent("download");
      await page.getByRole("button", { name: "Save picture" }).click();
      const f = await before;
      if (shots) await f.saveAs(`.factory/evidence/${w}-post-picture.png`);
      if (shots && w === 390) {
        await page.getByLabel("Add photos").setInputFiles(["public/pwa-512.png"]);
        await page.waitForTimeout(600);
        const withPhoto = page.waitForEvent("download");
        await page.getByRole("button", { name: "Save picture" }).click();
        await (await withPhoto).saveAs(".factory/evidence/390-post-picture-photo.png");
      }
    }
    if (shots)
      await page.screenshot({ path: `.factory/evidence/${w}-v11-${r}.png`, fullPage: true });
  }
});

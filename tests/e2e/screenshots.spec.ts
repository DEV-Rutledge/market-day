import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { addProduct, sellButton, startDay } from "./helpers";

// Evidence and the Labs listing image. Run with: SCREENSHOTS=1 npx playwright test screenshots
test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=1 to capture");
test.use({ deviceScaleFactor: 2 });

const products: [string, string][] = [
  ["Sourdough loaf", "8"],
  ["Wildflower honey", "12"],
  ["Strawberry jam", "7"],
  ["Eggs (dozen)", "6"],
  ["Microgreens", "5"],
  ["Tamales (6)", "15"],
];

async function seed(page: Page) {
  for (const [n, p] of products) await addProduct(page, n, p);
  await page.getByRole("button", { name: "Not now" }).click();
  await startDay(page, "Downtown Saturday Market", {
    "Sourdough loaf": "24",
    "Wildflower honey": "12",
    "Strawberry jam": "18",
    "Eggs (dozen)": "10",
  });
  const taps: [string, "Cash" | "Card" | "Other", number][] = [
    ["Sourdough loaf", "Cash", 9],
    ["Wildflower honey", "Card", 7],
    ["Strawberry jam", "Card", 5],
    ["Eggs (dozen)", "Cash", 10],
    ["Tamales (6)", "Other", 4],
    ["Microgreens", "Card", 3],
  ];
  for (const [name, method, n] of taps) {
    await page.getByRole("radio", { name: method }).click();
    for (let i = 0; i < n; i++) await sellButton(page, name).click();
  }
  await page.getByRole("radio", { name: "Cash" }).click();
}

test("capture", async ({ page }, info) => {
  const w = info.project.name === "phone" ? 390 : 1280;
  const shot = (name: string) =>
    page.screenshot({ path: `.factory/evidence/${w}-${name}.png`, fullPage: true });

  await page.goto("/#/products");
  await shot("products-empty");
  await seed(page);
  await expect(page.getByTestId("day-total")).toHaveText("$326.00");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `.factory/evidence/${w}-sell.png` });
  if (w === 390) await page.screenshot({ path: "docs/sell-phone.png" });

  await page.getByRole("button", { name: "End day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End day" }).click();
  await expect(page.getByTestId("summary-total")).toHaveText("$326.00");
  await shot("summary");
  if (w === 390) await page.screenshot({ path: "docs/summary-phone.png" });

  await page.goto("/#/history");
  await shot("history");
  await page.goto("/#/settings");
  await shot("settings");
  await page.goto("/#/products");
  await shot("products");

  // No sideways scroll anywhere.
  for (const r of ["sell", "products", "history", "settings", "install"]) {
    await page.goto(`/#/${r}`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${r} scrolls sideways at ${w}px`).toBe(0);
  }
});

test.describe("iPhone install guide", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });
  test("capture", async ({ page }, info) => {
    test.skip(info.project.name !== "phone");
    await page.goto("/#/install");
    await page.screenshot({ path: ".factory/evidence/390-install-iphone.png", fullPage: true });
  });
});

test("listing image (16:10) for Labs", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  const img = async (p: string) =>
    `data:image/png;base64,${(await readFile(p)).toString("base64")}`;
  const font = (
    await readFile(
      "node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
    )
  ).toString("base64");
  const [sell, summary] = await Promise.all([
    img("docs/sell-phone.png"),
    img("docs/summary-phone.png"),
  ]);
  await page.setViewportSize({ width: 800, height: 500 });
  await page.goto("/");
  await page.setContent(`<!doctype html><html><head><style>
    @font-face{font-family:"SG";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:300 700}
    body{margin:0;width:800px;height:500px;background:#232326;font-family:"SG",system-ui,sans-serif;color:#f4f2f7;overflow:hidden;position:relative}
    .rule{position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,#7b5ccf,#9b7be0,#8fc8ff,#7fe0c3)}
    .text{position:absolute;left:44px;top:150px;width:320px}
    h1{font-size:50px;margin:0 0 14px;letter-spacing:-1px;white-space:nowrap}
    p{font-size:22px;line-height:1.35;color:#c9c7d1;margin:0 0 18px}
    .tags{font-size:17px;color:#c9b6ff}
    img{position:absolute;width:190px;border-radius:22px;border:6px solid #3a3a40;box-shadow:0 20px 50px rgba(0,0,0,.5)}
    .a{left:370px;top:40px}.b{left:580px;top:80px}
  </style></head><body><div class="rule"></div>
  <div class="text"><h1>Market Day</h1><p>Tap-to-sell tally for farmers market and craft fair booths.</p>
  <div class="tags">Free · Works offline · No account</div></div>
  <img class="a" src="${sell}"><img class="b" src="${summary}"></body></html>`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: "docs/screenshot.png" });
});

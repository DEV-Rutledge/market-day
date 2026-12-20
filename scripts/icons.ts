// Renders public/icon.svg to the PNG icons the PWA manifest and iOS need. Run: npx tsx scripts/icons.ts
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const svg = await readFile("public/icon.svg", "utf8");
const maskable = svg
  .replace('rx="112" ', "")
  .replace(
    '<g transform="translate(96 112)">',
    '<g transform="translate(256 256) scale(0.8) translate(-160 -144)">',
  );

const targets = [
  { file: "public/pwa-192.png", size: 192, svg },
  { file: "public/pwa-512.png", size: 512, svg },
  { file: "public/pwa-maskable-512.png", size: 512, svg: maskable },
  { file: "public/apple-touch-icon.png", size: 180, svg: maskable },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0">${t.svg.replace("<svg ", `<svg width="${t.size}" height="${t.size}" `)}</body></html>`,
  );
  await page.screenshot({ path: t.file, omitBackground: true });
  console.log("wrote", t.file);
}
await browser.close();

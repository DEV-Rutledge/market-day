import { formatPrice } from "../lib/money";
import { pictureItems, type PostItem, type PostText } from "../services/post";

/** 4:5 portrait: the tallest picture Facebook and Instagram show whole in the feed. */
export const POST_W = 1080;
export const POST_H = 1350;

const FONT = '"Space Grotesk Variable", system-ui, sans-serif';
const PAD = 64;
const INK = "#232326";
const MUTED = "#5c5a63";

/** Shortens text with … until it fits. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let t = text;
  while (t && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Fills a box with a photo, cropping the edges rather than stretching it. */
function cover(
  ctx: CanvasRenderingContext2D,
  img: ImageBitmap,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

/** Draws the post. Everything happens on this device; nothing is uploaded. */
export async function drawPost(
  canvas: HTMLCanvasElement,
  text: PostText,
  items: PostItem[],
  photos: ImageBitmap[],
): Promise<void> {
  await document.fonts.load(`700 80px ${FONT}`);
  canvas.width = POST_W;
  canvas.height = POST_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't make pictures");

  ctx.fillStyle = "#f4f2f7";
  ctx.fillRect(0, 0, POST_W, POST_H);

  // With many items the photo gives up some room to the list.
  const { shown, more } = pictureItems(items);
  const columns = photos.length && shown.length > 5 ? 2 : 1;
  const rows = Math.ceil(shown.length / columns);
  let y = 0;
  if (photos.length) {
    const photoH = rows > 4 ? 540 : 620;
    const gap = 8;
    const w = (POST_W - gap * (photos.length - 1)) / photos.length;
    photos.forEach((p, i) => cover(ctx, p, i * (w + gap), 0, w, photoH));
    y = photoH;
  }

  // Title band
  const bandH = text.market.trim() ? 210 : 160;
  ctx.fillStyle = INK;
  ctx.fillRect(0, y, POST_W, bandH);
  const rule = ctx.createLinearGradient(0, 0, POST_W, 0);
  ["#7b5ccf", "#9b7be0", "#8fc8ff", "#7fe0c3"].forEach((c, i) => rule.addColorStop(i / 3, c));
  ctx.fillStyle = rule;
  ctx.fillRect(0, y + bandH, POST_W, 10);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 84px ${FONT}`;
  ctx.fillText(fit(ctx, text.headline.trim() || "Fresh today", POST_W - PAD * 2), PAD, y + 108);
  if (text.market.trim()) {
    ctx.fillStyle = "#c9b6ff";
    ctx.font = `500 42px ${FONT}`;
    ctx.fillText(fit(ctx, text.market.trim(), POST_W - PAD * 2), PAD, y + 172);
  }
  y += bandH + 10;

  // Price list
  const note = text.note.trim();
  const footer = (note ? 90 : 40) + (more ? 50 : 0);
  const space = POST_H - y - footer - 40;
  const rowH = Math.min(110, space / Math.max(rows, 1));
  const size = Math.min(columns === 1 ? 54 : 40, rowH * 0.6);
  const colGap = 56;
  const colW = (POST_W - PAD * 2 - colGap * (columns - 1)) / columns;
  shown.forEach((item, i) => {
    const x = PAD + Math.floor(i / rows) * (colW + colGap);
    const base = y + 40 + (i % rows) * rowH + rowH * 0.62;
    const price = formatPrice(item.priceCents);
    ctx.fillStyle = "#5b3fa8";
    ctx.font = `700 ${size}px ${FONT}`;
    const priceW = ctx.measureText(price).width;
    ctx.fillText(price, x + colW - priceW, base);
    ctx.fillStyle = INK;
    // Long names get smaller before they get cut.
    const room = colW - priceW - 24;
    ctx.font = `500 ${size}px ${FONT}`;
    const shrink = Math.max(0.7, Math.min(1, room / ctx.measureText(item.name).width));
    ctx.font = `500 ${size * shrink}px ${FONT}`;
    ctx.fillText(fit(ctx, item.name, room), x, base);
  });

  ctx.fillStyle = MUTED;
  ctx.font = `500 36px ${FONT}`;
  if (more) ctx.fillText(`and ${more} more at the table`, PAD, POST_H - (note ? 110 : 50));
  if (note) ctx.fillText(fit(ctx, note, POST_W - PAD * 2), PAD, POST_H - 50);
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Couldn't make the picture"))),
      "image/png",
    ),
  );
}

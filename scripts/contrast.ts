// WCAG contrast for every text/background pair the app uses.
// Report: npx tsx scripts/contrast.ts > .factory/evidence/contrast.md
import { PRODUCT_COLORS } from "../src/lib/colors";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratio(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x) as [number, number];
  return (a + 0.05) / (b + 0.05);
}

/** [label, foreground, background, minimum] */
export const pairs: [string, string, string, number][] = [
  ...PRODUCT_COLORS.map(
    (c) =>
      [`Product name on ${c.label} tile`, "#232326", c.hex, 7] as [string, string, string, number],
  ),
  ["Body text on page", "#232326", "#f4f2f7", 7],
  ["Body text on card", "#232326", "#ffffff", 7],
  ["Muted text on page", "#5c5a63", "#f4f2f7", 4.5],
  ["Muted text on card", "#5c5a63", "#ffffff", 4.5],
  ["Muted text on muted panel", "#5c5a63", "#ebe8f1", 4.5],
  ["Button text on purple", "#ffffff", "#5b3fa8", 7],
  ["Links and selected tab (purple) on card", "#5b3fa8", "#ffffff", 4.5],
  ["Day total (white) on charcoal", "#ffffff", "#232326", 7],
  ["Market name (light grey) on charcoal", "#c9c7d1", "#232326", 7],
  ["Warning text on card", "#8a1c14", "#ffffff", 7],
  ["Sold out badge (white on red)", "#ffffff", "#8a1c14", 7],
  ["Error message", "#8a1c14", "#fde7e4", 4.5],
  ["Success message", "#14532d", "#e3f5ea", 4.5],
  ["Backup reminder text", "#232326", "#efe9ff", 7],
];

if (process.argv[1]?.endsWith("contrast.ts")) {
  console.log("# Contrast report: Market Day\n");
  console.log(
    "Measured with the WCAG 2 formula. Minimum: 7 for main text and totals (AAA), 4.5 for the rest (AA).\n",
  );
  console.log("| Pair | Foreground | Background | Ratio | Minimum | Pass |");
  console.log("|---|---|---|---|---|---|");
  for (const [label, fg, bg, min] of pairs) {
    const r = ratio(fg, bg);
    console.log(
      `| ${label} | \`${fg}\` | \`${bg}\` | ${r.toFixed(2)} | ${min} | ${r >= min ? "yes" : "NO"} |`,
    );
  }
}

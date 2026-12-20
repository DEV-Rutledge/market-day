/** Product tile colors. Charcoal (#232326) text on each is at least 8.6:1 (see tests/unit/contrast.test.ts). */
export const PRODUCT_COLORS = [
  { id: "lavender", hex: "#c9b6ff", label: "Lavender" },
  { id: "sky", hex: "#8fc8ff", label: "Sky" },
  { id: "mint", hex: "#7fe0c3", label: "Mint" },
  { id: "peach", hex: "#ffc9a8", label: "Peach" },
  { id: "sun", hex: "#ffe08a", label: "Sun" },
  { id: "rose", hex: "#ffb8d9", label: "Rose" },
  { id: "sage", hex: "#c8e6a0", label: "Sage" },
  { id: "stone", hex: "#e3e1e8", label: "Stone" },
] as const;

export type ProductColor = (typeof PRODUCT_COLORS)[number]["id"];

export function colorHex(id: string): string {
  return PRODUCT_COLORS.find((c) => c.id === id)?.hex ?? PRODUCT_COLORS[0].hex;
}

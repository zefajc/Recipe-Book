// Pretty-print scaled quantities. Keeps simple decimals; converts common fractions when close.
const FRACTIONS: Array<[number, string]> = [
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [1 / 2, "½"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
];

export function formatQuantity(qty: number | null | undefined): string {
  if (qty == null || Number.isNaN(qty)) return "";
  if (qty === 0) return "0";

  const whole = Math.floor(qty);
  const frac = qty - whole;
  if (frac < 0.02) return String(whole);

  for (const [val, glyph] of FRACTIONS) {
    if (Math.abs(frac - val) < 0.04) {
      return whole > 0 ? `${whole} ${glyph}` : glyph;
    }
  }

  // Fall back to up to 2 decimals, trimming trailing zeros.
  const rounded = Math.round(qty * 100) / 100;
  return String(rounded).replace(/\.?0+$/, "");
}

export function scaleQuantity(qty: number | null | undefined, factor: number): number | null {
  if (qty == null || Number.isNaN(qty)) return null;
  return qty * factor;
}

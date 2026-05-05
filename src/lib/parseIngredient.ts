// Best-effort ingredient line parser. Handles things like:
//   "2 cups flour"         -> { quantity: 2, unit: "cups", item: "flour" }
//   "1 1/2 tsp salt"       -> { quantity: 1.5, unit: "tsp", item: "salt" }
//   "½ cup olive oil"      -> { quantity: 0.5, unit: "cup", item: "olive oil" }
//   "3 eggs, beaten"       -> { quantity: 3, item: "eggs", note: "beaten" }
//   "salt to taste"        -> { item: "salt to taste" }

const UNICODE_FRACTIONS: Record<string, number> = {
  "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75,
  "⅕": 0.2, "⅖": 0.4, "⅗": 0.6, "⅘": 0.8, "⅙": 1 / 6, "⅚": 5 / 6, "⅛": 0.125,
  "⅜": 0.375, "⅝": 0.625, "⅞": 0.875,
};

const UNITS = new Set([
  "tsp", "teaspoon", "teaspoons",
  "tbsp", "tablespoon", "tablespoons",
  "cup", "cups",
  "oz", "ounce", "ounces",
  "lb", "lbs", "pound", "pounds",
  "g", "gram", "grams",
  "kg", "kilogram", "kilograms",
  "ml", "milliliter", "milliliters",
  "l", "liter", "liters",
  "pinch", "dash",
  "clove", "cloves",
  "can", "cans", "package", "packages", "stick", "sticks",
  "slice", "slices", "piece", "pieces",
]);

export type ParsedIngredient = {
  quantity: number | null;
  unit: string | null;
  item: string;
  note: string | null;
};

function parseNumberToken(tok: string): number | null {
  // Unicode fraction alone
  if (UNICODE_FRACTIONS[tok] != null) return UNICODE_FRACTIONS[tok];
  // Mixed like "1½"
  const mixed = tok.match(/^(\d+)([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/);
  if (mixed) return Number(mixed[1]) + UNICODE_FRACTIONS[mixed[2]];
  // Fraction "a/b"
  const frac = tok.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  // Decimal
  if (/^\d+(\.\d+)?$/.test(tok)) return Number(tok);
  return null;
}

export function parseIngredient(raw: string): ParsedIngredient {
  let line = raw.trim().replace(/\s+/g, " ");
  if (!line) return { quantity: null, unit: null, item: "", note: null };

  // Pull off a trailing note after a comma.
  let note: string | null = null;
  const commaIdx = line.indexOf(",");
  if (commaIdx > -1) {
    note = line.slice(commaIdx + 1).trim() || null;
    line = line.slice(0, commaIdx).trim();
  }

  const tokens = line.split(" ");
  let quantity: number | null = null;

  // Try to consume up to two leading numeric tokens (e.g. "1 1/2").
  const first = tokens[0] != null ? parseNumberToken(tokens[0]) : null;
  if (first != null) {
    tokens.shift();
    const second = tokens[0] != null ? parseNumberToken(tokens[0]) : null;
    if (second != null && second < 1) {
      tokens.shift();
      quantity = first + second;
    } else {
      quantity = first;
    }
  }

  // Optional unit token.
  let unit: string | null = null;
  if (tokens.length > 0) {
    const candidate = tokens[0].toLowerCase().replace(/\.$/, "");
    if (UNITS.has(candidate)) {
      unit = candidate;
      tokens.shift();
    }
  }

  const item = tokens.join(" ").trim();
  return { quantity, unit, item: item || raw.trim(), note };
}

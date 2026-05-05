import { formatQuantity } from "./units";

type RawIngredient = {
  quantity: number | null;
  unit: string | null;
  item: string;
  note: string | null;
};

type Selection = {
  recipeId: string;
  recipeTitle: string;
  factor: number;
  ingredients: RawIngredient[];
};

export type AggregatedItem = {
  key: string;
  item: string;
  unit: string | null;
  totalQuantity: number | null;
  hasUnknownQty: boolean;
  display: string;
  sources: { recipeId: string; recipeTitle: string }[];
};

function normItem(s: string): string {
  return s.toLowerCase().trim().replace(/\s+/g, " ");
}

export function aggregateIngredients(selections: Selection[]): AggregatedItem[] {
  const map = new Map<string, AggregatedItem>();

  for (const sel of selections) {
    for (const ing of sel.ingredients) {
      const itemKey = normItem(ing.item);
      const unitKey = ing.unit ? ing.unit.toLowerCase() : "";
      const key = `${itemKey}::${unitKey}`;
      const existing = map.get(key);
      const scaled = ing.quantity == null ? null : ing.quantity * sel.factor;

      if (!existing) {
        map.set(key, {
          key,
          item: ing.item,
          unit: ing.unit,
          totalQuantity: scaled,
          hasUnknownQty: scaled == null,
          display: "",
          sources: [{ recipeId: sel.recipeId, recipeTitle: sel.recipeTitle }],
        });
      } else {
        if (scaled == null) {
          existing.hasUnknownQty = true;
        } else if (existing.totalQuantity == null) {
          existing.totalQuantity = scaled;
        } else {
          existing.totalQuantity += scaled;
        }
        if (!existing.sources.some((s) => s.recipeId === sel.recipeId)) {
          existing.sources.push({ recipeId: sel.recipeId, recipeTitle: sel.recipeTitle });
        }
      }
    }
  }

  const items = Array.from(map.values());
  for (const it of items) {
    const qty = formatQuantity(it.totalQuantity);
    const parts = [qty, it.unit ?? "", it.item].filter(Boolean).join(" ");
    it.display = it.hasUnknownQty && it.totalQuantity == null
      ? `${it.item}${it.unit ? ` (${it.unit})` : ""}`
      : it.hasUnknownQty
        ? `${parts} (+ some)`
        : parts;
  }

  items.sort((a, b) => a.item.localeCompare(b.item));
  return items;
}

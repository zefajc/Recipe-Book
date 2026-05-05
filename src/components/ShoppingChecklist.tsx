"use client";

import { useState } from "react";
import type { AggregatedItem } from "@/lib/shoppingList";

export function ShoppingChecklist({ items }: { items: AggregatedItem[] }) {
  const [checked, setChecked] = useState<Set<string>>(new Set());

  const toggle = (key: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <ul className="divide-y divide-ink/10">
      {items.map((item) => {
        const isOn = checked.has(item.key);
        return (
          <li key={item.key} className="py-2">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={isOn}
                onChange={() => toggle(item.key)}
                className="mt-1 h-4 w-4"
              />
              <span className={`flex-1 ${isOn ? "text-ink/40 line-through" : ""}`}>
                <span className="font-medium">{item.display}</span>
                {item.sources.length > 0 && (
                  <span className="ml-2 text-xs text-ink/50">
                    ({item.sources.map((s) => s.recipeTitle).join(", ")})
                  </span>
                )}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

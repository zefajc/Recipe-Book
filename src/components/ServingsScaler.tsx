"use client";

import { useMemo, useState } from "react";
import { formatQuantity, scaleQuantity } from "@/lib/units";

type Ingredient = {
  id: string;
  position: number;
  quantity: number | null;
  unit: string | null;
  item: string;
  note: string | null;
};

export function ServingsScaler({
  baseServings,
  ingredients,
}: {
  baseServings: number;
  ingredients: Ingredient[];
}) {
  const [target, setTarget] = useState(baseServings);
  const factor = useMemo(
    () => (baseServings > 0 ? target / baseServings : 1),
    [baseServings, target],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-ink/10 bg-ink/5 p-3 text-sm">
        <span className="font-semibold">Servings</span>
        <button
          type="button"
          className="btn-ghost h-8 w-8 p-0"
          onClick={() => setTarget((s) => Math.max(1, s - 1))}
          aria-label="Decrease servings"
        >
          −
        </button>
        <input
          type="number"
          min={1}
          value={target}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n) && n > 0) setTarget(Math.round(n));
          }}
          className="input w-20 text-center"
        />
        <button
          type="button"
          className="btn-ghost h-8 w-8 p-0"
          onClick={() => setTarget((s) => s + 1)}
          aria-label="Increase servings"
        >
          +
        </button>
        {target !== baseServings && (
          <button
            type="button"
            className="text-xs text-accent underline"
            onClick={() => setTarget(baseServings)}
          >
            reset to {baseServings}
          </button>
        )}
        <span className="ml-auto text-xs text-ink/60">
          scaling by ×{factor.toFixed(2).replace(/\.?0+$/, "")}
        </span>
      </div>

      <ul className="space-y-1.5">
        {ingredients.map((ing) => {
          const scaled = scaleQuantity(ing.quantity, factor);
          const qty = formatQuantity(scaled);
          return (
            <li key={ing.id} className="flex gap-2 text-[0.95rem]">
              <span className="min-w-[5rem] font-semibold tabular-nums">
                {qty}
                {qty && ing.unit ? " " : ""}
                {ing.unit ?? ""}
              </span>
              <span>
                {ing.item}
                {ing.note ? <span className="text-ink/60">, {ing.note}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

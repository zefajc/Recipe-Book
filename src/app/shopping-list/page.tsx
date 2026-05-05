import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { aggregateIngredients } from "@/lib/shoppingList";
import { ShoppingChecklist } from "@/components/ShoppingChecklist";

type SearchParams = Record<string, string | string[] | undefined>;

function asArray(v: string | string[] | undefined): string[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

export default async function ShoppingListPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const selectedIds = asArray(searchParams.ids).flatMap((s) => s.split(",")).filter(Boolean);
  const uniqueIds = Array.from(new Set(selectedIds));

  const allRecipes = await prisma.recipe.findMany({
    orderBy: { title: "asc" },
    select: { id: true, title: true, servings: true },
  });

  let aggregated: ReturnType<typeof aggregateIngredients> = [];
  let usedRecipes: { id: string; title: string; baseServings: number; targetServings: number }[] = [];

  if (uniqueIds.length > 0) {
    const recipes = await prisma.recipe.findMany({
      where: { id: { in: uniqueIds } },
      include: { ingredients: { orderBy: { position: "asc" } } },
    });

    const selections = recipes.map((r) => {
      const raw = searchParams[`s_${r.id}`];
      const target = Math.max(
        1,
        Math.round(Number(Array.isArray(raw) ? raw[0] : raw) || r.servings || 1),
      );
      const base = r.servings || 1;
      const factor = target / base;
      usedRecipes.push({ id: r.id, title: r.title, baseServings: base, targetServings: target });
      return {
        recipeId: r.id,
        recipeTitle: r.title,
        factor,
        ingredients: r.ingredients.map((ing) => ({
          quantity: ing.quantity,
          unit: ing.unit,
          item: ing.item,
          note: ing.note,
        })),
      };
    });

    aggregated = aggregateIngredients(selections);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Shopping list</h1>
        <p className="mt-1 text-sm text-ink/60">
          Pick recipes, set the servings you want to cook, and we'll combine
          ingredients across all of them.
        </p>
      </div>

      {allRecipes.length === 0 ? (
        <p className="card text-sm text-ink/60">
          No recipes yet. <Link href="/recipes/new" className="underline">Create one</Link>.
        </p>
      ) : (
        <form className="card space-y-3" method="get">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {allRecipes.map((r) => {
              const checked = uniqueIds.includes(r.id);
              const raw = searchParams[`s_${r.id}`];
              const target = Number(Array.isArray(raw) ? raw[0] : raw) || r.servings || 1;
              return (
                <label key={r.id} className="flex items-center gap-3 rounded-md border border-ink/10 p-2 text-sm">
                  <input
                    type="checkbox"
                    name="ids"
                    value={r.id}
                    defaultChecked={checked}
                    className="h-4 w-4"
                  />
                  <span className="flex-1 truncate">{r.title}</span>
                  <span className="text-xs text-ink/60">serves</span>
                  <input
                    type="number"
                    min={1}
                    name={`s_${r.id}`}
                    defaultValue={target}
                    className="input w-20 py-1 text-sm"
                  />
                </label>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn-primary">Build list</button>
          </div>
        </form>
      )}

      {aggregated.length > 0 && (
        <section className="card space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {aggregated.length} item{aggregated.length === 1 ? "" : "s"}
            </h2>
            <p className="text-xs text-ink/60">
              From{" "}
              {usedRecipes.map((r, i) => (
                <span key={r.id}>
                  {i > 0 ? ", " : ""}
                  <Link href={`/recipes/${r.id}`} className="underline">{r.title}</Link>
                  {r.targetServings !== r.baseServings ? ` (×${(r.targetServings / r.baseServings).toFixed(2).replace(/\.?0+$/, "")})` : ""}
                </span>
              ))}
            </p>
          </div>
          <ShoppingChecklist items={aggregated} />
        </section>
      )}
    </div>
  );
}

import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatQuantity } from "@/lib/units";
import { PrintButton } from "@/components/PrintButton";

export const metadata = { title: "Print recipe" };

export default async function PrintRecipePage({ params }: { params: { id: string } }) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: params.id },
    include: {
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
      tags: { include: { tag: true } },
    },
  });
  if (!recipe) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <style>{`
        @media print {
          header[data-app-header], footer[data-app-footer], [data-print-hide] { display: none !important; }
          main { padding: 0 !important; }
          body { background: white !important; }
        }
      `}</style>

      <div data-print-hide className="mb-6 flex justify-between gap-2 print:hidden">
        <a href={`/recipes/${recipe.id}`} className="btn-ghost">← Back</a>
        <PrintButton />
      </div>

      <article className="space-y-6">
        <header className="border-b border-ink/20 pb-4">
          <h1 className="text-3xl font-semibold tracking-tight">{recipe.title}</h1>
          {recipe.description && (
            <p className="mt-2 text-ink/70">{recipe.description}</p>
          )}
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink/60">
            {recipe.servings ? <span>Serves {recipe.servings}</span> : null}
            {recipe.prepMinutes ? <span>Prep {recipe.prepMinutes}m</span> : null}
            {recipe.cookMinutes ? <span>Cook {recipe.cookMinutes}m</span> : null}
            {recipe.sourceName ? <span>{recipe.sourceName}</span> : null}
            {recipe.tags.map((rt) => (
              <span key={rt.tagId}>#{rt.tag.name}</span>
            ))}
          </div>
        </header>

        <section>
          <h2 className="mb-2 text-lg font-semibold">Ingredients</h2>
          <ul className="space-y-1">
            {recipe.ingredients.map((ing) => {
              const qty = formatQuantity(ing.quantity);
              return (
                <li key={ing.id} className="flex gap-2">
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
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">Steps</h2>
          <ol className="list-decimal space-y-2 pl-5">
            {recipe.steps.map((s) => (
              <li key={s.id} className="leading-relaxed">{s.text}</li>
            ))}
          </ol>
        </section>

        {recipe.notes && (
          <section>
            <h2 className="mb-2 text-lg font-semibold">Notes</h2>
            <p className="whitespace-pre-wrap leading-relaxed text-ink/80">{recipe.notes}</p>
          </section>
        )}

        {recipe.sourceUrl && (
          <footer className="border-t border-ink/20 pt-3 text-xs text-ink/50">
            Source: {recipe.sourceUrl}
          </footer>
        )}
      </article>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ServingsScaler } from "@/components/ServingsScaler";
import { deleteRecipeAction } from "@/lib/recipes";

export default async function RecipePage({ params }: { params: { id: string } }) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: params.id },
    include: {
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
      tags: { include: { tag: true } },
    },
  });
  if (!recipe) notFound();

  const deleteWithId = deleteRecipeAction.bind(null, recipe.id);

  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{recipe.title}</h1>
            {recipe.description && (
              <p className="mt-2 max-w-2xl text-ink/70">{recipe.description}</p>
            )}
          </div>
          <div className="flex gap-2">
            <Link href={`/recipes/${recipe.id}/edit`} className="btn-ghost">Edit</Link>
            <form action={deleteWithId}>
              <button
                className="btn-danger"
                type="submit"
                formNoValidate
              >
                Delete
              </button>
            </form>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink/60">
          {recipe.sourceUrl ? (
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-ink"
            >
              {recipe.sourceName ?? recipe.sourceUrl}
            </a>
          ) : recipe.sourceName ? (
            <span>{recipe.sourceName}</span>
          ) : null}
          {recipe.prepMinutes ? <span>· prep {recipe.prepMinutes}m</span> : null}
          {recipe.cookMinutes ? <span>· cook {recipe.cookMinutes}m</span> : null}
          {recipe.tags.map((rt) => (
            <Link
              key={rt.tagId}
              href={`/?tag=${encodeURIComponent(rt.tag.name)}`}
              className="tag-pill"
            >
              {rt.tag.name}
            </Link>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_1.2fr]">
        <section className="card">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink/60">
            Ingredients
          </h2>
          {recipe.ingredients.length === 0 ? (
            <p className="text-sm text-ink/50">No ingredients yet.</p>
          ) : (
            <ServingsScaler
              baseServings={recipe.servings || 1}
              ingredients={recipe.ingredients}
            />
          )}
        </section>

        <section className="card">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink/60">
            Steps
          </h2>
          {recipe.steps.length === 0 ? (
            <p className="text-sm text-ink/50">No steps yet.</p>
          ) : (
            <ol className="space-y-3">
              {recipe.steps.map((s, i) => (
                <li key={s.id} className="flex gap-3">
                  <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-accent/10 text-sm font-semibold text-accent">
                    {i + 1}
                  </span>
                  <p className="leading-relaxed">{s.text}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {recipe.notes && (
        <section className="card">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink/60">
            Notes
          </h2>
          <p className="whitespace-pre-wrap leading-relaxed text-ink/80">
            {recipe.notes}
          </p>
        </section>
      )}
    </article>
  );
}

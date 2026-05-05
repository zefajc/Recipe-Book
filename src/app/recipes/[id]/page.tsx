import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ServingsScaler } from "@/components/ServingsScaler";
import {
  deleteRecipeAction,
  deleteSnapshotAction,
  forkRecipeAction,
  restoreSnapshotAction,
  saveSnapshotAction,
} from "@/lib/recipes";
import { deleteCookLogAction, logCookAction } from "@/lib/cookLog";

function formatDate(d: Date): string {
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function RecipePage({ params }: { params: { id: string } }) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: params.id },
    include: {
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
      tags: { include: { tag: true } },
      forkedFrom: true,
      forks: { orderBy: { createdAt: "desc" } },
      snapshots: { orderBy: { createdAt: "desc" } },
      cookLogs: { orderBy: { cookedAt: "desc" } },
    },
  });
  if (!recipe) notFound();

  const deleteWithId = deleteRecipeAction.bind(null, recipe.id);
  const forkWithId = forkRecipeAction.bind(null, recipe.id);
  const saveSnapshotWithId = saveSnapshotAction.bind(null, recipe.id);
  const logCookWithId = logCookAction.bind(null, recipe.id);

  const ratedLogs = recipe.cookLogs.filter((l) => l.rating != null);
  const avgRating =
    ratedLogs.length > 0
      ? ratedLogs.reduce((sum, l) => sum + (l.rating ?? 0), 0) / ratedLogs.length
      : null;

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
          <div className="flex flex-wrap gap-2">
            <Link href={`/recipes/${recipe.id}/cook`} className="btn-primary">Cook</Link>
            <Link href={`/recipes/${recipe.id}/print`} className="btn-ghost">Print / PDF</Link>
            <a href={`/recipes/${recipe.id}/markdown`} className="btn-ghost">Markdown</a>
            <form action={forkWithId}>
              <button className="btn-ghost" type="submit">Fork</button>
            </form>
            <Link href={`/recipes/${recipe.id}/edit`} className="btn-ghost">Edit</Link>
            <form action={deleteWithId}>
              <button className="btn-danger" type="submit" formNoValidate>Delete</button>
            </form>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink/60">
          {recipe.sourceUrl ? (
            <a href={recipe.sourceUrl} target="_blank" rel="noreferrer" className="underline hover:text-ink">
              {recipe.sourceName ?? recipe.sourceUrl}
            </a>
          ) : recipe.sourceName ? (
            <span>{recipe.sourceName}</span>
          ) : null}
          {recipe.prepMinutes ? <span>· prep {recipe.prepMinutes}m</span> : null}
          {recipe.cookMinutes ? <span>· cook {recipe.cookMinutes}m</span> : null}
          {recipe.tags.map((rt) => (
            <Link key={rt.tagId} href={`/?tag=${encodeURIComponent(rt.tag.name)}`} className="tag-pill">
              {rt.tag.name}
            </Link>
          ))}
        </div>
        {(recipe.forkedFrom || recipe.forks.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink/60">
            {recipe.forkedFrom && (
              <span>
                Forked from{" "}
                <Link href={`/recipes/${recipe.forkedFrom.id}`} className="underline">
                  {recipe.forkedFrom.title}
                </Link>
              </span>
            )}
            {recipe.forks.length > 0 && (
              <span>
                Forks:{" "}
                {recipe.forks.map((f, i) => (
                  <span key={f.id}>
                    {i > 0 ? ", " : ""}
                    <Link href={`/recipes/${f.id}`} className="underline">{f.title}</Link>
                  </span>
                ))}
              </span>
            )}
          </div>
        )}
      </header>

      {recipe.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={recipe.imageUrl}
          alt={recipe.title}
          className="max-h-96 w-full rounded-lg object-cover shadow-sm"
        />
      )}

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
          <p className="whitespace-pre-wrap leading-relaxed text-ink/80">{recipe.notes}</p>
        </section>
      )}

      <section className="card">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/60">
            Cook log
          </h2>
          <p className="text-xs text-ink/60">
            Cooked {recipe.cookLogs.length} time{recipe.cookLogs.length === 1 ? "" : "s"}
            {avgRating != null
              ? ` · avg ${avgRating.toFixed(1)} ★ across ${ratedLogs.length}`
              : ""}
          </p>
        </div>
        <form action={logCookWithId} className="grid grid-cols-1 gap-2 md:grid-cols-[7rem_5rem_1fr_auto]">
          <input type="hidden" name="next" value={`/recipes/${recipe.id}`} />
          <select name="rating" defaultValue="" className="input">
            <option value="">No rating</option>
            <option value="1">★☆☆☆☆</option>
            <option value="2">★★☆☆☆</option>
            <option value="3">★★★☆☆</option>
            <option value="4">★★★★☆</option>
            <option value="5">★★★★★</option>
          </select>
          <input
            type="number"
            min={1}
            name="servings"
            defaultValue={recipe.servings}
            className="input"
            aria-label="Servings cooked"
          />
          <input
            type="text"
            name="notes"
            placeholder="Notes (e.g. cut sugar by half, used buttermilk)"
            className="input"
          />
          <button type="submit" className="btn-ghost">Log cook</button>
        </form>
        {recipe.cookLogs.length === 0 ? (
          <p className="mt-4 text-sm text-ink/50">
            No cooks logged yet. Use the form above or finish via Cook mode.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-ink/10">
            {recipe.cookLogs.map((log) => {
              const remove = deleteCookLogAction.bind(null, log.id);
              return (
                <li key={log.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono tabular-nums text-ink/60">
                      {formatDate(log.cookedAt)}
                    </span>
                    {log.rating != null && (
                      <span className="text-accent">
                        {"★".repeat(log.rating)}
                        <span className="text-ink/20">{"★".repeat(5 - log.rating)}</span>
                      </span>
                    )}
                    {log.servings ? (
                      <span className="text-ink/60">· {log.servings} servings</span>
                    ) : null}
                    {log.notes && <span className="text-ink/80">— {log.notes}</span>}
                  </div>
                  <form action={remove}>
                    <button
                      className="text-xs text-ink/50 underline hover:text-red-700"
                      type="submit"
                      formNoValidate
                    >
                      delete
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink/60">
          Version history
        </h2>
        <form action={saveSnapshotWithId} className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[12rem]">
            <label className="label" htmlFor="snap-label">Snapshot label (optional)</label>
            <input
              id="snap-label"
              name="label"
              className="input"
              placeholder="e.g. Thanksgiving 2024 — used buttermilk"
            />
          </div>
          <button type="submit" className="btn-ghost">Save snapshot</button>
        </form>
        {recipe.snapshots.length === 0 ? (
          <p className="mt-4 text-sm text-ink/50">
            No snapshots yet. Save one before tweaking to keep a copy of the current version.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-ink/10">
            {recipe.snapshots.map((snap) => {
              const restore = restoreSnapshotAction.bind(null, snap.id);
              const remove = deleteSnapshotAction.bind(null, snap.id);
              return (
                <li key={snap.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <span className="font-semibold">{snap.label ?? "Snapshot"}</span>
                    <span className="ml-2 text-ink/60">{formatDate(snap.createdAt)}</span>
                  </div>
                  <div className="flex gap-2">
                    <form action={restore}>
                      <button className="btn-ghost" type="submit">Restore</button>
                    </form>
                    <form action={remove}>
                      <button className="btn-danger" type="submit" formNoValidate>Delete</button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </article>
  );
}

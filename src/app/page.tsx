import Link from "next/link";
import { prisma } from "@/lib/prisma";

type SearchParams = { q?: string; tag?: string };

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const q = (searchParams.q ?? "").trim();
  const tag = (searchParams.tag ?? "").trim().toLowerCase();

  const recipes = await prisma.recipe.findMany({
    where: {
      AND: [
        q
          ? {
              OR: [
                { title: { contains: q } },
                { description: { contains: q } },
                { notes: { contains: q } },
                { ingredients: { some: { item: { contains: q } } } },
              ],
            }
          : {},
        tag ? { tags: { some: { tag: { name: tag } } } } : {},
      ],
    },
    include: {
      tags: { include: { tag: true } },
      cookLogs: { select: { rating: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const allTags = await prisma.tag.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Your recipes</h1>
          <p className="mt-1 text-sm text-ink/60">
            {recipes.length} {recipes.length === 1 ? "recipe" : "recipes"}
            {q ? ` matching "${q}"` : ""}
            {tag ? ` tagged "${tag}"` : ""}
          </p>
        </div>
        <form className="flex flex-1 gap-2 md:max-w-md" action="/" method="get">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search title, ingredient, notes…"
            className="input"
          />
          {tag ? <input type="hidden" name="tag" value={tag} /> : null}
          <button className="btn-ghost" type="submit">Search</button>
        </form>
      </section>

      {allTags.length > 0 && (
        <section className="flex flex-wrap gap-2">
          <Link
            href="/"
            className={`tag-pill ${!tag ? "bg-ink text-white" : ""}`}
          >
            All
          </Link>
          {allTags.map((t) => (
            <Link
              key={t.id}
              href={`/?tag=${encodeURIComponent(t.name)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`tag-pill ${tag === t.name ? "bg-ink text-white" : ""}`}
            >
              {t.name}
            </Link>
          ))}
        </section>
      )}

      {recipes.length === 0 ? (
        <div className="card text-center">
          <h2 className="text-lg font-semibold">No recipes yet</h2>
          <p className="mt-2 text-sm text-ink/60">
            Add one manually or import from a URL.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link href="/recipes/new" className="btn-ghost">Create</Link>
            <Link href="/import" className="btn-primary">Import from URL</Link>
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link
                href={`/recipes/${r.id}`}
                className="card flex h-full flex-col justify-between transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <h3 className="text-lg font-semibold">{r.title}</h3>
                  {r.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-ink/70">
                      {r.description}
                    </p>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink/60">
                  {r.sourceName && <span>· {r.sourceName}</span>}
                  {r.servings ? <span>· serves {r.servings}</span> : null}
                  {r.cookLogs.length > 0 && (() => {
                    const rated = r.cookLogs.filter((l) => l.rating != null);
                    const avg = rated.length
                      ? rated.reduce((sum, l) => sum + (l.rating ?? 0), 0) / rated.length
                      : null;
                    return (
                      <span>
                        · cooked {r.cookLogs.length}×
                        {avg != null ? ` · ${avg.toFixed(1)}★` : ""}
                      </span>
                    );
                  })()}
                  {r.tags.map((rt) => (
                    <span key={rt.tagId} className="tag-pill">{rt.tag.name}</span>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function formatDate(d: Date): string {
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function CookedLogPage() {
  const logs = await prisma.cookLog.findMany({
    orderBy: { cookedAt: "desc" },
    include: { recipe: { select: { id: true, title: true } } },
    take: 100,
  });

  const all = await prisma.cookLog.groupBy({
    by: ["recipeId"],
    _count: { _all: true },
    _avg: { rating: true },
  });
  const recipes = await prisma.recipe.findMany({
    where: { id: { in: all.map((a) => a.recipeId) } },
    select: { id: true, title: true },
  });
  const titleById = Object.fromEntries(recipes.map((r) => [r.id, r.title]));
  const stats = all
    .map((a) => ({
      recipeId: a.recipeId,
      title: titleById[a.recipeId] ?? "(deleted)",
      count: a._count._all,
      avg: a._avg.rating,
    }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cook log</h1>
        <p className="mt-1 text-sm text-ink/60">
          Every recipe you've cooked, with ratings and notes. Last 100 entries.
        </p>
      </div>

      {stats.length > 0 && (
        <section className="card">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink/60">
            Most cooked
          </h2>
          <ul className="divide-y divide-ink/10">
            {stats.slice(0, 8).map((s) => (
              <li key={s.recipeId} className="flex items-baseline justify-between gap-2 py-2 text-sm">
                <Link href={`/recipes/${s.recipeId}`} className="font-medium underline">
                  {s.title}
                </Link>
                <span className="text-ink/60">
                  {s.count}× cooked
                  {s.avg != null ? ` · avg ${s.avg.toFixed(1)} ★` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {logs.length === 0 ? (
        <p className="card text-sm text-ink/60">
          No cooks logged yet. Open a recipe and use Cook mode, or log one manually.
        </p>
      ) : (
        <ul className="card divide-y divide-ink/10">
          {logs.map((log) => (
            <li key={log.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-mono tabular-nums text-ink/60">{formatDate(log.cookedAt)}</span>
                <Link href={`/recipes/${log.recipe.id}`} className="font-medium underline">
                  {log.recipe.title}
                </Link>
                {log.rating != null && (
                  <span className="text-accent">
                    {"★".repeat(log.rating)}
                    <span className="text-ink/20">{"★".repeat(5 - log.rating)}</span>
                  </span>
                )}
                {log.servings ? <span className="text-ink/60">· {log.servings} servings</span> : null}
                {log.notes && <span className="text-ink/80">— {log.notes}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

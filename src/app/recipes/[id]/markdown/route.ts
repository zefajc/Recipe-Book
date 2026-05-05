import { prisma } from "@/lib/prisma";
import { formatQuantity } from "@/lib/units";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "recipe";
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: params.id },
    include: {
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
      tags: { include: { tag: true } },
    },
  });
  if (!recipe) return new Response("Not found", { status: 404 });

  const lines: string[] = [];
  lines.push(`# ${recipe.title}`);
  lines.push("");
  if (recipe.description) {
    lines.push(`> ${recipe.description.replace(/\n/g, " ")}`);
    lines.push("");
  }

  const meta: string[] = [];
  if (recipe.servings) meta.push(`**Serves:** ${recipe.servings}`);
  if (recipe.prepMinutes) meta.push(`**Prep:** ${recipe.prepMinutes}m`);
  if (recipe.cookMinutes) meta.push(`**Cook:** ${recipe.cookMinutes}m`);
  if (recipe.sourceUrl) {
    meta.push(`**Source:** [${recipe.sourceName ?? recipe.sourceUrl}](${recipe.sourceUrl})`);
  } else if (recipe.sourceName) {
    meta.push(`**Source:** ${recipe.sourceName}`);
  }
  if (meta.length) {
    lines.push(meta.join(" · "));
    lines.push("");
  }

  if (recipe.tags.length) {
    lines.push(recipe.tags.map((rt) => `\`${rt.tag.name}\``).join(" "));
    lines.push("");
  }

  lines.push("## Ingredients");
  lines.push("");
  for (const ing of recipe.ingredients) {
    const qty = formatQuantity(ing.quantity);
    const parts = [qty, ing.unit ?? "", ing.item].filter(Boolean).join(" ");
    const suffix = ing.note ? `, ${ing.note}` : "";
    lines.push(`- ${parts}${suffix}`);
  }
  lines.push("");

  lines.push("## Steps");
  lines.push("");
  recipe.steps.forEach((s, i) => {
    lines.push(`${i + 1}. ${s.text}`);
  });
  lines.push("");

  if (recipe.notes) {
    lines.push("## Notes");
    lines.push("");
    lines.push(recipe.notes);
    lines.push("");
  }

  const body = lines.join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slugify(recipe.title)}.md"`,
    },
  });
}

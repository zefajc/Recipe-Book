import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CookMode } from "@/components/CookMode";

export const metadata = { title: "Cook mode" };

export default async function CookPage({ params }: { params: { id: string } }) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: params.id },
    include: {
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
    },
  });
  if (!recipe) notFound();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-ink/60">
        <Link href={`/recipes/${recipe.id}`} className="underline">← Back to recipe</Link>
        <span>Screen will stay awake while cooking.</span>
      </div>
      <CookMode
        recipeId={recipe.id}
        recipeTitle={recipe.title}
        baseServings={recipe.servings || 1}
        ingredients={recipe.ingredients}
        steps={recipe.steps}
      />
    </div>
  );
}

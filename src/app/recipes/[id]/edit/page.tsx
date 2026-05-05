import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { RecipeForm } from "@/components/RecipeForm";
import { updateRecipeAction } from "@/lib/recipes";
import { formatQuantity } from "@/lib/units";

export default async function EditRecipePage({ params }: { params: { id: string } }) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: params.id },
    include: {
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
      tags: { include: { tag: true } },
    },
  });
  if (!recipe) notFound();

  const ingredientText = recipe.ingredients
    .map((ing) => {
      const qty = formatQuantity(ing.quantity);
      const parts = [qty, ing.unit ?? "", ing.item].filter(Boolean).join(" ");
      return ing.note ? `${parts}, ${ing.note}` : parts;
    })
    .join("\n");

  const stepsText = recipe.steps.map((s) => s.text).join("\n");
  const tagsText = recipe.tags.map((rt) => rt.tag.name).join(", ");

  const action = updateRecipeAction.bind(null, recipe.id);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Edit recipe</h1>
      <RecipeForm
        action={action}
        submitLabel="Save changes"
        initial={{
          title: recipe.title,
          description: recipe.description,
          sourceUrl: recipe.sourceUrl,
          sourceName: recipe.sourceName,
          imageUrl: recipe.imageUrl,
          servings: recipe.servings,
          prepMinutes: recipe.prepMinutes,
          cookMinutes: recipe.cookMinutes,
          notes: recipe.notes,
          ingredients: ingredientText,
          steps: stepsText,
          tags: tagsText,
        }}
      />
    </div>
  );
}

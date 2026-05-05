import { RecipeForm } from "@/components/RecipeForm";
import { createRecipeAction } from "@/lib/recipes";

export default function NewRecipePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">New recipe</h1>
      <RecipeForm action={createRecipeAction} submitLabel="Create recipe" />
    </div>
  );
}

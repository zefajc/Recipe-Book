"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { parseIngredient } from "./parseIngredient";
import { importRecipeFromUrl } from "./importRecipe";

type RecipeInput = {
  title: string;
  description?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  imageUrl?: string | null;
  servings: number;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  notes?: string | null;
  ingredientLines: string[];
  stepLines: string[];
  tagNames: string[];
};

function readNumber(v: FormDataEntryValue | null): number | null {
  if (v == null) return null;
  const s = String(v).trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function readString(v: FormDataEntryValue | null): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

function splitLines(v: FormDataEntryValue | null): string[] {
  if (v == null) return [];
  return String(v)
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitTags(v: FormDataEntryValue | null): string[] {
  if (v == null) return [];
  return Array.from(
    new Set(
      String(v)
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

function readForm(form: FormData): RecipeInput {
  const title = readString(form.get("title"));
  if (!title) throw new Error("Title is required.");
  const servings = readNumber(form.get("servings")) ?? 1;
  return {
    title,
    description: readString(form.get("description")),
    sourceUrl: readString(form.get("sourceUrl")),
    sourceName: readString(form.get("sourceName")),
    imageUrl: readString(form.get("imageUrl")),
    servings: Math.max(1, Math.round(servings)),
    prepMinutes: readNumber(form.get("prepMinutes")),
    cookMinutes: readNumber(form.get("cookMinutes")),
    notes: readString(form.get("notes")),
    ingredientLines: splitLines(form.get("ingredients")),
    stepLines: splitLines(form.get("steps")),
    tagNames: splitTags(form.get("tags")),
  };
}

async function upsertTags(names: string[]) {
  return Promise.all(
    names.map((name) =>
      prisma.tag.upsert({ where: { name }, update: {}, create: { name } }),
    ),
  );
}

export async function createRecipeAction(form: FormData) {
  const data = readForm(form);
  const tags = await upsertTags(data.tagNames);

  const recipe = await prisma.recipe.create({
    data: {
      title: data.title,
      description: data.description,
      sourceUrl: data.sourceUrl,
      sourceName: data.sourceName,
      imageUrl: data.imageUrl,
      servings: data.servings,
      prepMinutes: data.prepMinutes,
      cookMinutes: data.cookMinutes,
      notes: data.notes,
      ingredients: {
        create: data.ingredientLines.map((line, i) => {
          const parsed = parseIngredient(line);
          return {
            position: i,
            quantity: parsed.quantity,
            unit: parsed.unit,
            item: parsed.item,
            note: parsed.note,
          };
        }),
      },
      steps: {
        create: data.stepLines.map((text, i) => ({ position: i, text })),
      },
      tags: { create: tags.map((t) => ({ tagId: t.id })) },
    },
  });

  revalidatePath("/");
  redirect(`/recipes/${recipe.id}`);
}

export async function updateRecipeAction(id: string, form: FormData) {
  const data = readForm(form);
  const tags = await upsertTags(data.tagNames);

  await prisma.$transaction([
    prisma.ingredient.deleteMany({ where: { recipeId: id } }),
    prisma.step.deleteMany({ where: { recipeId: id } }),
    prisma.recipeTag.deleteMany({ where: { recipeId: id } }),
    prisma.recipe.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        sourceUrl: data.sourceUrl,
        sourceName: data.sourceName,
        imageUrl: data.imageUrl,
        servings: data.servings,
        prepMinutes: data.prepMinutes,
        cookMinutes: data.cookMinutes,
        notes: data.notes,
        ingredients: {
          create: data.ingredientLines.map((line, i) => {
            const parsed = parseIngredient(line);
            return {
              position: i,
              quantity: parsed.quantity,
              unit: parsed.unit,
              item: parsed.item,
              note: parsed.note,
            };
          }),
        },
        steps: {
          create: data.stepLines.map((text, i) => ({ position: i, text })),
        },
        tags: { create: tags.map((t) => ({ tagId: t.id })) },
      },
    }),
  ]);

  revalidatePath("/");
  revalidatePath(`/recipes/${id}`);
  redirect(`/recipes/${id}`);
}

export async function deleteRecipeAction(id: string) {
  await prisma.recipe.delete({ where: { id } });
  revalidatePath("/");
  redirect("/");
}

export async function importFromUrlAction(form: FormData) {
  const url = readString(form.get("url"));
  if (!url) throw new Error("URL is required.");

  const data = await importRecipeFromUrl(url);
  const tags = await upsertTags(data.tags);

  const recipe = await prisma.recipe.create({
    data: {
      title: data.title,
      description: data.description,
      sourceUrl: data.sourceUrl,
      sourceName: data.sourceName,
      imageUrl: data.imageUrl,
      servings: data.servings ?? 1,
      prepMinutes: data.prepMinutes,
      cookMinutes: data.cookMinutes,
      ingredients: {
        create: data.ingredients.map((line, i) => {
          const parsed = parseIngredient(line);
          return {
            position: i,
            quantity: parsed.quantity,
            unit: parsed.unit,
            item: parsed.item,
            note: parsed.note,
          };
        }),
      },
      steps: {
        create: data.steps.map((text, i) => ({ position: i, text })),
      },
      tags: { create: tags.map((t) => ({ tagId: t.id })) },
    },
  });

  revalidatePath("/");
  redirect(`/recipes/${recipe.id}`);
}

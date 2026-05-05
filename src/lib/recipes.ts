"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { parseIngredient } from "./parseIngredient";
import { importRecipeFromUrl } from "./importRecipe";
import { saveUploadedImage } from "./uploads";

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
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s || null;
}

function splitLines(v: FormDataEntryValue | null): string[] {
  if (v == null || typeof v !== "string") return [];
  return v
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitTags(v: FormDataEntryValue | null): string[] {
  if (v == null || typeof v !== "string") return [];
  return Array.from(
    new Set(
      v
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

async function readForm(form: FormData): Promise<RecipeInput> {
  const title = readString(form.get("title"));
  if (!title) throw new Error("Title is required.");
  const servings = readNumber(form.get("servings")) ?? 1;

  const uploaded = await saveUploadedImage(form.get("imageFile"));
  const imageUrl = uploaded ?? readString(form.get("imageUrl"));

  return {
    title,
    description: readString(form.get("description")),
    sourceUrl: readString(form.get("sourceUrl")),
    sourceName: readString(form.get("sourceName")),
    imageUrl,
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

function ingredientsFromLines(lines: string[]) {
  return lines.map((line, i) => {
    const parsed = parseIngredient(line);
    return {
      position: i,
      quantity: parsed.quantity,
      unit: parsed.unit,
      item: parsed.item,
      note: parsed.note,
    };
  });
}

export async function createRecipeAction(form: FormData) {
  const data = await readForm(form);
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
      ingredients: { create: ingredientsFromLines(data.ingredientLines) },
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
  const data = await readForm(form);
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
        ingredients: { create: ingredientsFromLines(data.ingredientLines) },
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
      ingredients: { create: ingredientsFromLines(data.ingredients) },
      steps: {
        create: data.steps.map((text, i) => ({ position: i, text })),
      },
      tags: { create: tags.map((t) => ({ tagId: t.id })) },
    },
  });

  revalidatePath("/");
  redirect(`/recipes/${recipe.id}`);
}

// --- Forks ---------------------------------------------------------------

export async function forkRecipeAction(id: string) {
  const source = await prisma.recipe.findUnique({
    where: { id },
    include: {
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
      tags: { include: { tag: true } },
    },
  });
  if (!source) throw new Error("Recipe not found.");

  const fork = await prisma.recipe.create({
    data: {
      title: `${source.title} (copy)`,
      description: source.description,
      sourceUrl: source.sourceUrl,
      sourceName: source.sourceName,
      imageUrl: source.imageUrl,
      servings: source.servings,
      prepMinutes: source.prepMinutes,
      cookMinutes: source.cookMinutes,
      notes: source.notes,
      forkedFromId: source.id,
      ingredients: {
        create: source.ingredients.map((ing) => ({
          position: ing.position,
          quantity: ing.quantity,
          unit: ing.unit,
          item: ing.item,
          note: ing.note,
        })),
      },
      steps: {
        create: source.steps.map((s) => ({ position: s.position, text: s.text })),
      },
      tags: {
        create: source.tags.map((rt) => ({ tagId: rt.tagId })),
      },
    },
  });

  revalidatePath("/");
  redirect(`/recipes/${fork.id}/edit`);
}

// --- Snapshots -----------------------------------------------------------

type SnapshotData = {
  title: string;
  description: string | null;
  sourceUrl: string | null;
  sourceName: string | null;
  imageUrl: string | null;
  servings: number;
  prepMinutes: number | null;
  cookMinutes: number | null;
  notes: string | null;
  ingredients: { position: number; quantity: number | null; unit: string | null; item: string; note: string | null }[];
  steps: { position: number; text: string }[];
  tags: string[];
};

export async function saveSnapshotAction(id: string, form: FormData) {
  const label = readString(form.get("label"));
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: {
      ingredients: { orderBy: { position: "asc" } },
      steps: { orderBy: { position: "asc" } },
      tags: { include: { tag: true } },
    },
  });
  if (!recipe) throw new Error("Recipe not found.");

  const data: SnapshotData = {
    title: recipe.title,
    description: recipe.description,
    sourceUrl: recipe.sourceUrl,
    sourceName: recipe.sourceName,
    imageUrl: recipe.imageUrl,
    servings: recipe.servings,
    prepMinutes: recipe.prepMinutes,
    cookMinutes: recipe.cookMinutes,
    notes: recipe.notes,
    ingredients: recipe.ingredients.map((ing) => ({
      position: ing.position,
      quantity: ing.quantity,
      unit: ing.unit,
      item: ing.item,
      note: ing.note,
    })),
    steps: recipe.steps.map((s) => ({ position: s.position, text: s.text })),
    tags: recipe.tags.map((rt) => rt.tag.name),
  };

  await prisma.recipeSnapshot.create({
    data: { recipeId: id, label, data: JSON.stringify(data) },
  });

  revalidatePath(`/recipes/${id}`);
}

export async function restoreSnapshotAction(snapshotId: string) {
  const snap = await prisma.recipeSnapshot.findUnique({ where: { id: snapshotId } });
  if (!snap) throw new Error("Snapshot not found.");
  const data = JSON.parse(snap.data) as SnapshotData;
  const tags = await upsertTags(data.tags);

  await prisma.$transaction([
    prisma.ingredient.deleteMany({ where: { recipeId: snap.recipeId } }),
    prisma.step.deleteMany({ where: { recipeId: snap.recipeId } }),
    prisma.recipeTag.deleteMany({ where: { recipeId: snap.recipeId } }),
    prisma.recipe.update({
      where: { id: snap.recipeId },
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
          create: data.ingredients.map((ing) => ({
            position: ing.position,
            quantity: ing.quantity,
            unit: ing.unit,
            item: ing.item,
            note: ing.note,
          })),
        },
        steps: {
          create: data.steps.map((s) => ({ position: s.position, text: s.text })),
        },
        tags: { create: tags.map((t) => ({ tagId: t.id })) },
      },
    }),
  ]);

  revalidatePath(`/recipes/${snap.recipeId}`);
  redirect(`/recipes/${snap.recipeId}`);
}

export async function deleteSnapshotAction(snapshotId: string) {
  const snap = await prisma.recipeSnapshot.findUnique({ where: { id: snapshotId } });
  if (!snap) return;
  await prisma.recipeSnapshot.delete({ where: { id: snapshotId } });
  revalidatePath(`/recipes/${snap.recipeId}`);
}

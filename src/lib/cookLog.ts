"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";

function readNumber(v: FormDataEntryValue | null): number | null {
  if (v == null) return null;
  const s = String(v).trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function readString(v: FormDataEntryValue | null): string | null {
  if (v == null || typeof v !== "string") return null;
  const s = v.trim();
  return s || null;
}

export async function logCookAction(recipeId: string, form: FormData) {
  const rating = readNumber(form.get("rating"));
  const servings = readNumber(form.get("servings"));
  const notes = readString(form.get("notes"));
  const next = readString(form.get("next")) ?? `/recipes/${recipeId}`;

  await prisma.cookLog.create({
    data: {
      recipeId,
      rating: rating != null ? Math.max(1, Math.min(5, Math.round(rating))) : null,
      servings: servings != null ? Math.max(1, Math.round(servings)) : null,
      notes,
    },
  });

  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath("/cooked");
  redirect(next);
}

export async function deleteCookLogAction(id: string) {
  const log = await prisma.cookLog.findUnique({ where: { id } });
  if (!log) return;
  await prisma.cookLog.delete({ where: { id } });
  revalidatePath(`/recipes/${log.recipeId}`);
  revalidatePath("/cooked");
}

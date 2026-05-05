import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const MAX_BYTES = 8 * 1024 * 1024;

// Persists an uploaded image and returns the public URL, or null if no real
// upload was provided. When BLOB_READ_WRITE_TOKEN is set (production on
// Vercel), images go to Vercel Blob; otherwise they go to the local
// public/uploads/ directory (good for local dev).
export async function saveUploadedImage(value: FormDataEntryValue | null): Promise<string | null> {
  if (!value || typeof value === "string") return null;
  const file = value as File;
  if (!file.size || !file.name) return null;

  const ext = EXT_BY_TYPE[file.type] ?? path.extname(file.name).replace(".", "").toLowerCase();
  if (!ext || !/^[a-z0-9]+$/.test(ext)) {
    throw new Error("Unsupported image type.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("Image is too large (max 8 MB).");
  }

  const filename = `${randomUUID()}.${ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`uploads/${filename}`, file, {
      access: "public",
      contentType: file.type || `image/${ext}`,
      addRandomSuffix: false,
    });
    return blob.url;
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOAD_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

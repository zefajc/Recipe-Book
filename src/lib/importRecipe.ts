// Fetch a URL and try to extract a recipe from its JSON-LD `Recipe` block.
// Falls back to OpenGraph metadata for title/image when no JSON-LD is found.

export type ImportedRecipe = {
  title: string;
  description: string | null;
  imageUrl: string | null;
  sourceUrl: string;
  sourceName: string | null;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  ingredients: string[];
  steps: string[];
  tags: string[];
};

function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function toStr(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number") return String(v);
  if (v && typeof v === "object" && "@value" in (v as Record<string, unknown>)) {
    return toStr((v as Record<string, unknown>)["@value"]);
  }
  return null;
}

function parseISODurationToMinutes(d: string | null): number | null {
  if (!d) return null;
  const m = d.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return null;
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  return h * 60 + min || null;
}

function parseServings(v: unknown): number | null {
  const s = toStr(v);
  if (!s) return null;
  const m = s.match(/\d+/);
  return m ? Number(m[0]) : null;
}

function extractInstructions(raw: unknown): string[] {
  const out: string[] = [];
  const visit = (n: unknown) => {
    if (!n) return;
    if (typeof n === "string") {
      // Some sites stuff multiple steps into one string separated by newlines.
      n.split(/\n+/).map((s) => s.trim()).filter(Boolean).forEach((s) => out.push(s));
      return;
    }
    if (Array.isArray(n)) return n.forEach(visit);
    if (typeof n === "object") {
      const obj = n as Record<string, unknown>;
      const t = obj["@type"];
      if (t === "HowToSection" && obj.itemListElement) return visit(obj.itemListElement);
      if (obj.text) return visit(obj.text);
      if (obj.name) return visit(obj.name);
    }
  };
  visit(raw);
  return out;
}

function findRecipeNode(json: unknown): Record<string, unknown> | null {
  const visit = (n: unknown): Record<string, unknown> | null => {
    if (!n) return null;
    if (Array.isArray(n)) {
      for (const item of n) {
        const r = visit(item);
        if (r) return r;
      }
      return null;
    }
    if (typeof n === "object") {
      const obj = n as Record<string, unknown>;
      const types = asArray(obj["@type"]).map(String);
      if (types.includes("Recipe")) return obj;
      if (obj["@graph"]) return visit(obj["@graph"]);
    }
    return null;
  };
  return visit(json);
}

function extractJsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) != null) {
    try {
      blocks.push(JSON.parse(m[1].trim()));
    } catch {
      // Some sites have invalid JSON-LD; skip.
    }
  }
  return blocks;
}

function extractMeta(html: string, prop: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`,
    "i",
  );
  const m = html.match(re);
  return m ? m[1] : null;
}

function decodeHtml(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

export async function importRecipeFromUrl(url: string): Promise<ImportedRecipe> {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; RecipeBook/1.0; +https://localhost) AppleWebKit/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`Failed to fetch (${res.status})`);
  const html = await res.text();

  const blocks = extractJsonLdBlocks(html);
  let recipe: Record<string, unknown> | null = null;
  for (const b of blocks) {
    recipe = findRecipeNode(b);
    if (recipe) break;
  }

  const host = new URL(url).hostname.replace(/^www\./, "");
  const ogTitle = extractMeta(html, "og:title");
  const ogDescription = extractMeta(html, "og:description");
  const ogImage = extractMeta(html, "og:image");
  const ogSiteName = extractMeta(html, "og:site_name");

  if (!recipe) {
    return {
      title: ogTitle ?? host,
      description: ogDescription,
      imageUrl: ogImage,
      sourceUrl: url,
      sourceName: ogSiteName ?? host,
      servings: null,
      prepMinutes: null,
      cookMinutes: null,
      ingredients: [],
      steps: [],
      tags: [],
    };
  }

  const title = toStr(recipe.name) ?? ogTitle ?? host;
  const description = toStr(recipe.description) ?? ogDescription ?? null;

  let imageUrl: string | null = null;
  const img = recipe.image;
  if (typeof img === "string") imageUrl = img;
  else if (Array.isArray(img) && img.length) imageUrl = toStr(img[0]) ?? toStr((img[0] as any)?.url);
  else if (img && typeof img === "object") imageUrl = toStr((img as any).url);
  if (!imageUrl) imageUrl = ogImage;

  const ingredients = asArray<unknown>(recipe.recipeIngredient as any)
    .map((s) => toStr(s))
    .filter((s): s is string => !!s)
    .map(decodeHtml);

  const steps = extractInstructions(recipe.recipeInstructions).map(decodeHtml);

  const tags = [
    ...asArray<unknown>(recipe.recipeCategory as any),
    ...asArray<unknown>(recipe.recipeCuisine as any),
    ...asArray<unknown>(recipe.keywords as any).flatMap((k) => {
      const s = toStr(k);
      return s ? s.split(",").map((p) => p.trim()) : [];
    }),
  ]
    .map((t) => toStr(t))
    .filter((t): t is string => !!t)
    .map((t) => t.toLowerCase());

  return {
    title,
    description: description ? decodeHtml(description) : null,
    imageUrl,
    sourceUrl: url,
    sourceName: ogSiteName ?? host,
    servings: parseServings(recipe.recipeYield),
    prepMinutes: parseISODurationToMinutes(toStr(recipe.prepTime)),
    cookMinutes: parseISODurationToMinutes(toStr(recipe.cookTime)),
    ingredients,
    steps,
    tags: Array.from(new Set(tags)),
  };
}

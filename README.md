# Recipe Book

A personal recipe book for tracking, adjusting, and creating recipes from
the internet, books, and your own notes.

## Stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS
- Prisma + PostgreSQL (Neon free tier works great)
- Vercel Blob for uploaded recipe photos (optional; falls back to local
  filesystem in dev)

## Features

- Manual CRUD: title, description, servings, prep/cook time, ingredients, steps, notes, source, tags
- Import from URL: extracts the JSON-LD `Recipe` block used by most cooking sites; falls back to OpenGraph metadata
- Servings scaler: bump servings up or down on the recipe page; quantities recompute live
- Search across title, description, notes, and ingredients
- Tag filter
- Personal notes field for what you tweaked
- Image upload (stored on Vercel Blob in production, `public/uploads/` locally) or external image URL
- Fork: duplicate a recipe to experiment without touching the original; lineage shown on both
- Snapshots: capture the current state of a recipe with an optional label, restore later
- Print / PDF: clean print-friendly layout (use the browser's "save as PDF")
- Markdown export: download any recipe as a `.md` file
- Shopping list: pick recipes (with per-recipe servings overrides), auto-aggregate ingredients across them, check items off as you shop
- **Cook mode**: focused step-by-step view with screen wake-lock, big touch targets, parsed click-to-start timers ("bake for 25 minutes" → tap to run a countdown with beep + browser notification), and a finish flow that saves a cook log
- **Cook log**: each cook can be logged with a rating, servings cooked, and notes. Stats surface on the recipe card, the recipe page, and a global `/cooked` page that shows the most-cooked recipes

## Local development

You'll need a Postgres database. The simplest path is **[Neon](https://neon.tech)**'s
free tier — sign up, create a project, and copy the connection string.

```bash
cp .env.example .env
# Edit .env: paste your DATABASE_URL from Neon. Leave BLOB_READ_WRITE_TOKEN
# blank locally — image uploads will write to public/uploads/.

npm install
npm run setup        # runs prisma db push against your DATABASE_URL
npm run dev          # http://localhost:3000
```

Same-WiFi access from your phone (useful for Cook Mode):

```bash
npm run dev:lan      # http://<your-computer-ip>:3000
```

> **Pro tip — separate dev and prod data.** Neon has free database
> branching: create a `dev` branch off `main` and use the dev branch's
> connection string locally. That way local edits don't touch your
> production data.

## Deploy to Vercel

One-time setup (~10 minutes):

1. **Create a Postgres database**
   - [Neon](https://neon.tech) → New project → copy the connection string
     (the pooled one is fine). This is your `DATABASE_URL`.
   - Vercel Postgres also works; the connection string they give you is
     drop-in compatible.

2. **Push this repo to GitHub** (or GitLab/Bitbucket).

3. **Import into Vercel**
   - Vercel dashboard → "Add New" → "Project" → pick the repo.
   - In the project settings, **add environment variables**:
     - `DATABASE_URL` — the Postgres connection string from step 1.
     - `BLOB_READ_WRITE_TOKEN` — leave empty for now; we'll fill it in
       step 4.
   - Click Deploy. The first build will run `prisma db push` to create
     the tables, then build the Next.js app.

4. **Enable image uploads with Vercel Blob**
   - Vercel dashboard → your project → Storage → "Create" → Blob.
   - Connect it to the project; Vercel auto-injects
     `BLOB_READ_WRITE_TOKEN` into the environment.
   - Trigger a redeploy (push a commit, or click "Redeploy" in the
     Vercel UI). Image uploads will now go to Blob and be served from
     a CDN URL.

That's it. Subsequent deploys are automatic on every push to your
default branch.

### How deploys handle schema changes

Vercel runs `npm run build:vercel`, which is:

```
prisma generate && prisma db push --skip-generate && next build
```

`prisma db push` applies any schema changes to the live database. For
non-destructive changes (new columns, new tables) it just works. For
destructive changes (column drops/renames), Prisma will fail the build
loudly — run `prisma db push --accept-data-loss` from your machine
once against the prod DB before pushing the commit.

If you'd rather use formal migrations, replace `db push` with:

```
prisma migrate deploy
```

…and check `prisma/migrations/` into git after each schema change with
`prisma migrate dev --name <description>`.

## Notes on import

The importer reads JSON-LD `<script type="application/ld+json">` blocks and
finds a node with `@type: Recipe`. It pulls `name`, `description`, `image`,
`recipeYield`, `prepTime`, `cookTime`, `recipeIngredient`,
`recipeInstructions`, and tags from `recipeCategory`/`recipeCuisine`/`keywords`.

If a site has no JSON-LD recipe block, you'll get a stub with the title and
image from OpenGraph — fill in the ingredients and steps yourself.

## Editing imported recipes

Everything is editable after import. Ingredients are stored in a structured
form (quantity, unit, item, note); the form takes free-text lines and parses
them with a small heuristic, so things like `1 1/2 tsp salt` and `3 eggs,
beaten` round-trip cleanly.

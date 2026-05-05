# Recipe Book

A personal recipe book for tracking, adjusting, and creating recipes from
the internet, books, and your own notes.

## Stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS
- Prisma + SQLite (file-based, zero-infra)

## Features

- Manual CRUD: title, description, servings, prep/cook time, ingredients, steps, notes, source, tags
- Import from URL: extracts the JSON-LD `Recipe` block used by most cooking sites; falls back to OpenGraph metadata
- Servings scaler: bump servings up or down on the recipe page; quantities recompute live
- Search across title, description, notes, and ingredients
- Tag filter
- Personal notes field for what you tweaked
- Image upload (stored locally under `public/uploads/`) or external image URL
- Fork: duplicate a recipe to experiment without touching the original; lineage shown on both
- Snapshots: capture the current state of a recipe with an optional label, restore later
- Print / PDF: clean print-friendly layout (use the browser's "save as PDF")
- Markdown export: download any recipe as a `.md` file
- Shopping list: pick recipes (with per-recipe servings overrides), auto-aggregate ingredients across them, check items off as you shop
- **Cook mode**: focused step-by-step view with screen wake-lock, big touch targets, parsed click-to-start timers ("bake for 25 minutes" → tap to run a countdown with beep + browser notification), and a finish flow that saves a cook log
- **Cook log**: each cook can be logged with a rating, servings cooked, and notes. Stats surface on the recipe card, the recipe page, and a global `/cooked` page that shows the most-cooked recipes

## Getting started

```bash
npm install
npm run setup        # creates prisma/dev.db with the schema (first time only)
npm run dev          # http://localhost:3000
```

For a faster, "production-like" run:

```bash
npm run build
npm start            # http://localhost:3000
```

### Open it from your phone on the same WiFi

Bind the server to all interfaces and visit `http://<your-computer-ip>:3000`
from your phone (handy for Cook Mode in the kitchen):

```bash
npm run dev:lan      # or: npm run start:lan
```

Find your computer's IP with `ipconfig getifaddr en0` (macOS) or
`hostname -I` (Linux). Both devices need to be on the same network.

> **Where your data lives.** Recipes are stored in `prisma/dev.db`
> and uploaded photos in `public/uploads/`. Back up those two paths
> and you've backed up your entire recipe book.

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

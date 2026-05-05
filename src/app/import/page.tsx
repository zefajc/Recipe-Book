import { importFromUrlAction } from "@/lib/recipes";

export default function ImportPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Import from URL</h1>
        <p className="mt-1 text-sm text-ink/60">
          Paste a link to a recipe page. We'll extract the title, ingredients,
          steps, and image when the site exposes a JSON-LD <code>Recipe</code>{" "}
          block (most major cooking sites do). You can edit everything afterwards.
        </p>
      </div>

      <form action={importFromUrlAction} className="card space-y-4">
        <div>
          <label className="label" htmlFor="url">Recipe URL</label>
          <input
            id="url"
            name="url"
            type="url"
            required
            placeholder="https://example.com/best-pancakes"
            className="input"
          />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-primary">Import</button>
        </div>
      </form>
    </div>
  );
}

"use client";

type Initial = {
  title?: string;
  description?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  imageUrl?: string | null;
  servings?: number | null;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  notes?: string | null;
  ingredients?: string;
  steps?: string;
  tags?: string;
};

export function RecipeForm({
  action,
  initial = {},
  submitLabel = "Save recipe",
}: {
  action: (form: FormData) => void | Promise<void>;
  initial?: Initial;
  submitLabel?: string;
}) {
  return (
    <form action={action} encType="multipart/form-data" className="space-y-6">
      <div className="card space-y-4">
        <div>
          <label className="label" htmlFor="title">Title</label>
          <input id="title" name="title" required defaultValue={initial.title ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            rows={2}
            defaultValue={initial.description ?? ""}
            className="input"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="label" htmlFor="servings">Servings</label>
            <input
              id="servings"
              name="servings"
              type="number"
              min={1}
              defaultValue={initial.servings ?? 1}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="prepMinutes">Prep (min)</label>
            <input
              id="prepMinutes"
              name="prepMinutes"
              type="number"
              min={0}
              defaultValue={initial.prepMinutes ?? ""}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="cookMinutes">Cook (min)</label>
            <input
              id="cookMinutes"
              name="cookMinutes"
              type="number"
              min={0}
              defaultValue={initial.cookMinutes ?? ""}
              className="input"
            />
          </div>
        </div>
      </div>

      <div className="card space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/60">Ingredients</h2>
        <p className="text-xs text-ink/60">One per line. Examples: <code>2 cups flour</code>, <code>1 1/2 tsp salt</code>, <code>3 eggs, beaten</code>.</p>
        <textarea
          name="ingredients"
          rows={10}
          defaultValue={initial.ingredients ?? ""}
          className="input font-mono text-sm"
          placeholder={"2 cups flour\n1 tsp salt\n3 eggs, beaten"}
        />
      </div>

      <div className="card space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/60">Steps</h2>
        <p className="text-xs text-ink/60">One step per line.</p>
        <textarea
          name="steps"
          rows={10}
          defaultValue={initial.steps ?? ""}
          className="input font-mono text-sm"
          placeholder={"Whisk dry ingredients.\nBeat in eggs and milk until smooth.\nCook on a hot griddle."}
        />
      </div>

      <div className="card space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink/60">Notes & metadata</h2>
        <div>
          <label className="label" htmlFor="notes">Personal notes</label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            defaultValue={initial.notes ?? ""}
            className="input"
            placeholder="What you tweaked, what worked, what to try next time."
          />
        </div>
        <div>
          <label className="label" htmlFor="tags">Tags (comma-separated)</label>
          <input id="tags" name="tags" defaultValue={initial.tags ?? ""} className="input" placeholder="breakfast, vegetarian, quick" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="sourceUrl">Source URL</label>
            <input id="sourceUrl" name="sourceUrl" type="url" defaultValue={initial.sourceUrl ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="sourceName">Source name</label>
            <input id="sourceName" name="sourceName" defaultValue={initial.sourceName ?? ""} className="input" placeholder="Cookbook title, blog name…" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="imageUrl">Image URL</label>
            <input id="imageUrl" name="imageUrl" type="url" defaultValue={initial.imageUrl ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="imageFile">Or upload an image</label>
            <input id="imageFile" name="imageFile" type="file" accept="image/*" className="input file:mr-3 file:rounded file:border-0 file:bg-ink/10 file:px-3 file:py-1 file:text-sm" />
          </div>
        </div>
        {initial.imageUrl ? (
          <div className="text-xs text-ink/60">
            Current image: <a href={initial.imageUrl} target="_blank" rel="noreferrer" className="underline">{initial.imageUrl}</a>
            <span className="ml-1">— uploading a new file replaces it.</span>
          </div>
        ) : null}
      </div>

      <div className="flex justify-end gap-2">
        <button type="submit" className="btn-primary">{submitLabel}</button>
      </div>
    </form>
  );
}

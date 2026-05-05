import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card text-center">
      <h1 className="text-xl font-semibold">Recipe not found</h1>
      <p className="mt-2 text-sm text-ink/60">It may have been deleted.</p>
      <Link href="/" className="btn-ghost mt-4 inline-flex">Back to all recipes</Link>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Recipe Book",
  description: "Track, adjust, and create recipes from anywhere.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-serif antialiased">
        <header data-app-header className="border-b border-ink/10 bg-paper/80 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
            <Link href="/" className="text-xl font-semibold tracking-tight">
              Recipe Book
            </Link>
            <nav className="flex items-center gap-2 text-sm">
              <Link href="/" className="btn-ghost">All recipes</Link>
              <Link href="/cooked" className="btn-ghost">Cook log</Link>
              <Link href="/shopping-list" className="btn-ghost">Shopping list</Link>
              <Link href="/recipes/new" className="btn-ghost">New</Link>
              <Link href="/import" className="btn-primary">Import from URL</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
        <footer data-app-footer className="mx-auto max-w-5xl px-6 py-10 text-center text-xs text-ink/50">
          Local recipe book · stored in SQLite
        </footer>
      </body>
    </html>
  );
}

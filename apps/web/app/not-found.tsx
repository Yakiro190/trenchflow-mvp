import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">404</p>
      <h1 className="text-3xl font-semibold">Route not found</h1>
      <p className="text-zinc-400">Head back to the terminal and keep the flow clean.</p>
      <Link href="/" className="rounded-md border border-white/15 px-3 py-2 text-sm text-zinc-200">
        Return home
      </Link>
    </main>
  );
}

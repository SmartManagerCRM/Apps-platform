"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="container-x py-24 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-ink-muted">An unexpected error occurred.</p>
      <button onClick={reset} className="btn-primary mt-8">Try again</button>
    </section>
  );
}

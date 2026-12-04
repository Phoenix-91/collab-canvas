'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="center-state">
      <h1>Something interrupted your flow.</h1>
      <p className="muted">Please try loading this space again.</p>
      <button className="btn primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}

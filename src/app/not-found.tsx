import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="center-state">
      <h1>This space isn’t here.</h1>
      <p className="muted">The link may be incomplete, or the page may have moved.</p>
      <Link className="btn primary" href="/">
        Back to home
      </Link>
    </main>
  );
}

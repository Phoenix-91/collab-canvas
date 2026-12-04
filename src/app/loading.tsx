export default function Loading() {
  return (
    <main className="center-state" aria-label="Loading">
      <div className="skeleton" style={{ width: 280, height: 32 }} />
      <div className="skeleton" style={{ width: 400, maxWidth: '80vw', height: 180 }} />
    </main>
  );
}

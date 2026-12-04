'use client';
import dynamic from 'next/dynamic';
const Editor = dynamic(() => import('@/components/canvas/editor'), {
  ssr: false,
  loading: () => (
    <main className="center-state">
      <div className="skeleton" style={{ width: 300, height: 50 }} />
      <p>Making room for your ideas…</p>
    </main>
  ),
});
export function CanvasLoader({ id }: { id: string }) {
  return <Editor id={id} />;
}

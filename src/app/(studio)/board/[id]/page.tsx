import { CanvasLoader } from '@/components/canvas/canvas-loader';
export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CanvasLoader id={id} />;
}

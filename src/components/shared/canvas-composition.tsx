import { MousePointer2, Pencil, StickyNote, Type, Sparkles } from 'lucide-react';
export function CanvasComposition() {
  return (
    <div className="composition dots" aria-label="Illustrative canvas of connected ideas">
      <div className="canvas-caption">
        <Sparkles size={14} /> A little room to think
      </div>
      <svg className="links" viewBox="0 0 540 520" fill="none" aria-hidden="true">
        <path
          d="M210 180C290 180 250 110 370 115M190 235C280 255 240 320 345 300M330 340C300 410 245 420 190 410"
          stroke="#71717A"
          strokeWidth="2"
        />
        <path d="m360 109 12 6-10 8M335 293l13 7-12 6" stroke="#71717A" strokeWidth="2" />
      </svg>
      <div className="paper one">
        <small>THE STARTING POINT</small>Good things start
        <br />
        with “what if?”
      </div>
      <div className="idea-circle">Think bigger.</div>
      <div className="paper two">
        <small>NO WRONG ANSWERS</small>A messy idea
        <br />
        is still an idea.
      </div>
      <div className="paper three">
        Less overthinking.
        <br />
        More making.
      </div>
      <div className="mini-dock">
        <MousePointer2 size={18} />
        <Pencil size={18} />
        <StickyNote size={18} />
        <Type size={18} />
      </div>
    </div>
  );
}

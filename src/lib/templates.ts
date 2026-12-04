import { CanvasObject, defaultStyle } from '@/types/canvas';
export const templates = [
  { id: 'brainstorm', name: 'Brainstorm', description: 'Let the unexpected in.', color: '#DDF4B5' },
  { id: 'mindmap', name: 'Mind map', description: 'Connect the dots.', color: '#E8DFFF' },
  { id: 'kanban', name: 'Kanban', description: 'Make progress visible.', color: '#D9EEFF' },
  { id: 'roadmap', name: 'Roadmap', description: 'See what comes next.', color: '#FFDCC8' },
  { id: 'swot', name: 'SWOT', description: 'Find your next advantage.', color: '#E8DFFF' },
  {
    id: 'flowchart',
    name: 'Flowchart',
    description: 'Turn complexity into clarity.',
    color: '#DDF4B5',
  },
] as const;
export function makeTemplate(name: string, id: () => string): CanvasObject[] {
  const objects: CanvasObject[] = [];
  let order = 0;
  const note = (
    text: string,
    x: number,
    y: number,
    fill: string,
    width = 210,
    height = 150,
    type: 'sticky' | 'text' = 'sticky',
  ) => {
    const o: CanvasObject = {
      id: id(),
      type,
      text,
      x,
      y,
      width,
      height,
      rotation: 0,
      style: {
        ...defaultStyle,
        fill,
        stroke: 'transparent',
        fontSize: type === 'text' ? 34 : 22,
        bold: type === 'text',
      },
      version: 0,
      order: order++,
    };
    objects.push(o);
    return o.id;
  };
  const edge = (from: string, to: string) =>
    objects.push({
      id: id(),
      type: 'connector',
      from,
      to,
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      rotation: 0,
      style: { ...defaultStyle, fill: 'transparent', stroke: '#71717A', strokeWidth: 2 },
      version: 0,
      order: order++,
    });
  const palette = ['#DDF4B5', '#E8DFFF', '#FFDCC8', '#D9EEFF'];
  if (name === 'brainstorm') {
    note('What if we…', 100, 60, 'transparent', 600, 70, 'text');
    note('Start with a question.\nWhat are we solving?', 100, 190, palette[0]);
    note('Explore a wild idea', 350, 220, palette[1]);
    note('Build on something good', 610, 170, palette[2]);
    note('What would make it simpler?', 230, 410, palette[3]);
  }
  if (name === 'kanban' || name === 'roadmap') {
    const labels = name === 'kanban' ? ['To do', 'In progress', 'Done'] : ['Now', 'Next', 'Later'];
    labels.forEach((s, i) => {
      note(s, 100 + i * 280, 70, 'transparent', 250, 70, 'text');
      note(
        name === 'kanban' ? 'Add your first task' : 'Set an outcome',
        100 + i * 280,
        180,
        palette[i],
        240,
        160,
      );
    });
  }
  if (name === 'swot')
    ['Strengths', 'Weaknesses', 'Opportunities', 'Threats'].forEach((s, i) =>
      note(
        s + '\n\nAdd your insights',
        100 + (i % 2) * 330,
        80 + Math.floor(i / 2) * 260,
        palette[i],
        300,
        230,
      ),
    );
  if (name === 'mindmap') {
    const root = note('The big idea', 380, 260, palette[1]);
    ['People', 'Possibilities', 'Questions', 'Next steps'].forEach((s, i) => {
      const n = note(s, 100 + (i % 2) * 570, 70 + Math.floor(i / 2) * 420, palette[i]);
      edge(root, n);
    });
  }
  if (name === 'flowchart') {
    const ids = ['Start here', 'Explore the problem', 'Make a decision', 'Try it out'].map((s, i) =>
      note(s, 80 + i * 250, 220, palette[i], 210, 120),
    );
    ids.slice(1).forEach((n, i) => edge(ids[i], n));
  }
  return objects;
}

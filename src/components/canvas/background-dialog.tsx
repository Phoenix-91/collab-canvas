'use client';
import { useState } from 'react';
import type { CanvasBackground } from '@/types/canvas';
import { Modal } from '@/components/ui';

export function BackgroundDialog({
  background,
  onSave,
  onClose,
}: {
  background: CanvasBackground;
  onSave: (background: CanvasBackground) => Promise<void>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(background);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const colors = [
    { name: 'Match appearance', value: 'auto' },
    { name: 'White', value: '#ffffff' },
    { name: 'Paper', value: '#f7f7f2' },
    { name: 'Blue', value: '#edf4ff' },
    { name: 'Green', value: '#eff7ed' },
    { name: 'Rose', value: '#fff0f3' },
    { name: 'Charcoal', value: '#202124' },
  ];
  return (
    <Modal title="Canvas background" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await onSave(draft);
            onClose();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="muted">
          Choose a color and guide pattern for this board. Your app appearance stays the same.
        </p>
        <fieldset disabled={busy} className="background-settings">
          <legend>Background color</legend>
          <div className="background-swatches">
            {colors.map((color) => (
              <button
                type="button"
                key={color.value}
                aria-label={color.name}
                aria-pressed={draft.color === color.value}
                title={color.name}
                className={'background-swatch ' + (draft.color === color.value ? 'active' : '')}
                style={{ background: color.value === 'auto' ? 'var(--bg)' : color.value }}
                onClick={() => setDraft({ ...draft, color: color.value })}
              >
                {color.value === 'auto' ? 'Auto' : ''}
              </button>
            ))}
          </div>
          <label>
            Custom color
            <input
              type="color"
              aria-label="Custom canvas color"
              value={draft.color === 'auto' ? '#f7f7f2' : draft.color}
              onChange={(e) => setDraft({ ...draft, color: e.target.value })}
            />
          </label>
        </fieldset>
        <label>
          Guide pattern
          <select
            disabled={busy}
            value={draft.pattern}
            onChange={(e) =>
              setDraft({ ...draft, pattern: e.target.value as CanvasBackground['pattern'] })
            }
          >
            <option value="dots">Dots</option>
            <option value="grid">Grid</option>
            <option value="none">None</option>
          </select>
        </label>
        <div
          className="background-preview"
          aria-label="Background preview"
          style={{
            backgroundColor: draft.color === 'auto' ? 'var(--bg)' : draft.color,
            backgroundImage:
              draft.pattern === 'none'
                ? 'none'
                : draft.pattern === 'dots'
                  ? 'radial-gradient(#88888870 1px, transparent 1px)'
                  : 'linear-gradient(#88888830 1px, transparent 1px), linear-gradient(90deg, #88888830 1px, transparent 1px)',
          }}
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : 'Apply background'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

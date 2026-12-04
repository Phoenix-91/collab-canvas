'use client';
import { useState } from 'react';
import { Copy, Lock, Link as LinkIcon, Trash2 } from 'lucide-react';
import { Board } from '@/types/canvas';
import { api } from '@/lib/api';
import { Modal, useNotice } from '@/components/ui';
export function ShareDialog({
  board,
  onClose,
  onChange,
}: {
  board: Board;
  onClose: () => void;
  onChange: (board: Board) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const notify = useNotice((s) => s.notify);
  async function update(input: unknown) {
    setBusy(true);
    try {
      onChange(
        await api<Board>('/boards/' + board._id + '/share', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      );
      setEmail('');
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Make room for someone else." onClose={onClose}>
      <p className="muted">Share “{board.title}”</p>
      {board.role === 'owner' && (
        <>
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              void update({ email, role });
            }}
          >
            <input
              type="email"
              required
              placeholder="Invite an existing user by email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <select aria-label="Invite role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
            <button className="btn primary" disabled={busy}>
              Invite
            </button>
          </form>
          <div className="sharing-row">
            <Lock size={19} />
            <div>
              <strong>Board access</strong>
              <p className="muted small">Private boards require an invitation.</p>
            </div>
            <select
              aria-label="Board visibility"
              value={board.visibility}
              disabled={busy}
              onChange={(e) => void update({ visibility: e.target.value })}
            >
              <option value="private">Private</option>
              <option value="link">Anyone with the link</option>
            </select>
          </div>
          {board.visibility === 'link' && (
            <div className="sharing-row">
              <LinkIcon size={19} />
              <label htmlFor="link-role">Link visitors can</label>
              <select
                id="link-role"
                value={board.linkRole}
                disabled={busy}
                onChange={(e) => void update({ linkRole: e.target.value })}
              >
                <option value="viewer">View</option>
                <option value="editor">Edit</option>
              </select>
            </div>
          )}
          <div className="collaborator-list">
            {board.collaborators.map((c) => (
              <div className="sharing-row" key={c.user._id}>
                <span className="avatar">{c.user.name.slice(0, 1)}</span>
                <div>
                  <strong>{c.user.name}</strong>
                  <p className="small muted">{c.user.email}</p>
                </div>
                <select
                  aria-label={'Role for ' + c.user.name}
                  disabled={busy}
                  value={c.role}
                  onChange={(e) => void update({ email: c.user.email, role: e.target.value })}
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button
                  className="icon-btn"
                  disabled={busy}
                  aria-label={'Remove ' + c.user.name}
                  onClick={() => void update({ email: c.user.email, remove: true })}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      <button
        className="btn"
        style={{ marginTop: 20 }}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.origin + '/board/' + board._id);
            notify('Board link copied.');
          } catch {
            notify('Clipboard unavailable. Copy the board address from your browser.');
          }
        }}
      >
        <Copy size={16} /> Copy board link
      </button>
      <p className="small muted" style={{ marginTop: 12 }}>
        A copied link does not bypass a private board’s permissions. Visitors must sign in.
      </p>
    </Modal>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { Check, MessageSquare, Trash2, X } from 'lucide-react';
import type { Socket } from 'socket.io-client';
import type { Comment } from '@/types/canvas';
import { api } from '@/lib/api';
import { useNotice } from '@/components/ui';
export function CommentsPanel({
  boardId,
  userId,
  owner,
  editable,
  socket,
  position,
  onFocus,
  onClose,
}: {
  boardId: string;
  userId?: string;
  owner: boolean;
  editable: boolean;
  socket: Socket | null;
  position: { x: number; y: number };
  onFocus: (position: { x: number; y: number }) => void;
  onClose: () => void;
}) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState('');
  const notify = useNotice((s) => s.notify);
  async function load() {
    try {
      setComments(await api<Comment[]>('/boards/' + boardId + '/comments'));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
    socket?.on('comments:changed', load);
    return () => {
      socket?.off('comments:changed', load);
    };
  }, [boardId, socket]);
  async function change(id: string, input: unknown) {
    try {
      await api('/boards/' + boardId + '/comments/' + id, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      await load();
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <aside className="comments-panel">
      <div className="modal-head">
        <h2>Conversations</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close comments">
          <X size={18} />
        </button>
      </div>
      <label className="check-label">
        <input type="checkbox" checked={resolved} onChange={(e) => setResolved(e.target.checked)} />{' '}
        Show resolved
      </label>
      {error && (
        <div className="error">
          {error}
          <button onClick={() => void load()}>Retry</button>
        </div>
      )}
      <div className="comments-list">
        {comments
          .filter((c) => resolved || !c.resolved)
          .map((c) => (
            <article className="comment" key={c._id}>
              <div className="sharing-row">
                <span className="avatar">{c.userId.name.slice(0, 1)}</span>
                <strong>{c.userId.name}</strong>
                <span className="small muted">{new Date(c.createdAt).toLocaleDateString()}</span>
              </div>
              <button
                className="comment-content"
                title="Go to comment location"
                onClick={() => onFocus(c.position)}
              >
                {c.content}
              </button>
              <div className="comment-actions">
                {editable && (
                  <button onClick={() => void change(c._id, { resolved: !c.resolved })}>
                    <Check size={14} /> {c.resolved ? 'Reopen' : 'Resolve'}
                  </button>
                )}
                {editable && (owner || c.userId._id === userId) && (
                  <button
                    aria-label="Delete comment"
                    onClick={async () => {
                      try {
                        await api('/boards/' + boardId + '/comments/' + c._id, {
                          method: 'DELETE',
                        });
                        await load();
                      } catch (e) {
                        notify((e as Error).message);
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              {c.replies.map((r, i) => (
                <div className="reply" key={i}>
                  <strong>{r.userId.name}</strong>
                  <p>{r.content}</p>
                </div>
              ))}
              {editable && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    await change(c._id, { reply: String(new FormData(form).get('reply')) });
                    form.reset();
                  }}
                >
                  <input
                    name="reply"
                    placeholder="Add a reply…"
                    aria-label="Reply"
                    required
                    maxLength={3000}
                  />
                </form>
              )}
            </article>
          ))}
        {!comments.length && !error && (
          <div className="empty-workspace">
            <MessageSquare size={26} />
            <h3>Start a conversation.</h3>
            <p>Comments attach to the center of your current view.</p>
          </div>
        )}
      </div>
      {editable && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            try {
              await api('/boards/' + boardId + '/comments', {
                method: 'POST',
                body: JSON.stringify({
                  content: String(new FormData(form).get('content')),
                  position,
                }),
              });
              form.reset();
              await load();
            } catch (e) {
              notify((e as Error).message);
            }
          }}
        >
          <textarea
            name="content"
            placeholder="Leave a thought…"
            aria-label="New comment"
            required
            maxLength={3000}
          />
          <button className="btn primary">Post comment here</button>
        </form>
      )}
    </aside>
  );
}

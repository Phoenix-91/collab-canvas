'use client';
import { useState } from 'react';
import { User } from '@/types/canvas';
import { api, SERVER } from '@/lib/api';
import { Modal, applyTheme, useNotice } from '@/components/ui';
export function SettingsDialog({
  user,
  onChange,
  onClose,
}: {
  user: User;
  onChange: (user: User) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const notify = useNotice((s) => s.notify);
  return (
    <Modal title="Your corner of the studio." onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const form = new FormData(e.currentTarget);
          try {
            const updated = await api<User>('/users/profile', {
              method: 'PATCH',
              body: JSON.stringify(Object.fromEntries(form)),
            });
            onChange(updated);
            applyTheme(updated.theme);
            notify('Profile saved.');
          } catch (e) {
            notify((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="sharing-row">
          {user.avatar ? (
            <img className="avatar" src={SERVER + user.avatar} alt="Your avatar" />
          ) : (
            <span className="avatar">{user.name.slice(0, 1)}</span>
          )}
          <label className="btn">
            Change avatar
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const data = new FormData();
                data.append('file', file);
                try {
                  const { src } = await api<{ src: string }>('/uploads', {
                    method: 'POST',
                    body: data,
                  });
                  onChange(
                    await api<User>('/users/profile', {
                      method: 'PATCH',
                      body: JSON.stringify({ avatar: src }),
                    }),
                  );
                } catch (e) {
                  notify((e as Error).message);
                }
              }}
            />
          </label>
        </div>
        <label>
          Name
          <input name="name" defaultValue={user.name} required maxLength={80} />
        </label>
        <label>
          Email
          <input type="email" name="email" defaultValue={user.email} required />
        </label>
        <label>
          Appearance
          <select name="theme" defaultValue={user.theme}>
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <button className="btn primary" disabled={busy}>
          Save profile
        </button>
      </form>
      <details style={{ marginTop: 25 }}>
        <summary>Change password</summary>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            try {
              await api('/users/password', {
                method: 'PATCH',
                body: JSON.stringify(Object.fromEntries(new FormData(form))),
              });
              form.reset();
              notify('Password changed.');
            } catch (e) {
              notify((e as Error).message);
            }
          }}
        >
          <input
            type="password"
            name="currentPassword"
            placeholder="Current password"
            aria-label="Current password"
            required
            autoComplete="current-password"
          />
          <input
            type="password"
            name="password"
            placeholder="New password (at least 8 characters)"
            aria-label="New password"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
          />
          <button className="btn">Update password</button>
        </form>
      </details>
    </Modal>
  );
}

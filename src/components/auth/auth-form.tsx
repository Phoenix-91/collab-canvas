'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { Logo } from '@/components/shared/logo';
import { CanvasComposition } from '@/components/shared/canvas-composition';
import { api } from '@/lib/api';
export function AuthForm({ register = false }: { register?: boolean }) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <main className="auth-layout">
      <div className="auth-form">
        <Logo />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            const data = new FormData(e.currentTarget);
            try {
              await api('/auth/' + (register ? 'register' : 'login'), {
                method: 'POST',
                body: JSON.stringify(Object.fromEntries(data)),
              });
              router.push('/workspace');
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Unable to sign in.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="mono muted">YOUR CREATIVE SPACE</div>
          <h1>{register ? 'A fresh space for your ideas.' : 'Welcome back to your canvas.'}</h1>
          <p className="muted">
            {register
              ? 'Make room for better ideas. Start here.'
              : 'Pick up a thought. Take it somewhere new.'}
          </p>
          {register && (
            <label>
              Your name
              <input
                autoComplete="name"
                name="name"
                required
                maxLength={80}
                placeholder="How should we call you?"
              />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <div className="password">
              <input
                type={visible ? 'text' : 'password'}
                name="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                required
                minLength={8}
                maxLength={72}
                placeholder={register ? 'At least 8 characters' : 'Your password'}
              />
              <button
                type="button"
                onClick={() => setVisible(!visible)}
                aria-label={visible ? 'Hide password' : 'Show password'}
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            {busy ? 'One moment…' : register ? 'Create your account' : 'Sign in'}
          </button>
          <p style={{ fontSize: 14 }} className="muted">
            {register ? 'Already have an account?' : 'New around here?'}{' '}
            <Link className="text-link" href={register ? '/login' : '/register'}>
              {register ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </form>
        <p className="muted" style={{ fontSize: 12 }}>
          CollabCanvas · Make room for better ideas.
        </p>
      </div>
      <aside className="auth-art">
        <h2>
          Small scribbles.
          <br />
          Big possibilities.
        </h2>
        <CanvasComposition />
      </aside>
    </main>
  );
}

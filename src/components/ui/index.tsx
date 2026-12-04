'use client';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { create } from 'zustand';
type Notices = { message: string; notify: (message: string) => void };
export const useNotice = create<Notices>((set) => ({
  message: '',
  notify: (message) => {
    set({ message });
    setTimeout(() => set((s) => (s.message === message ? { message: '' } : {})), 6000);
  },
}));
export function Toast() {
  const { message, notify } = useNotice();
  return message ? (
    <div className="toast" role="status">
      {message}
      <button aria-label="Dismiss notification" onClick={() => notify('')}>
        <X size={17} />
      </button>
    </div>
  ) : null;
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button className="icon-btn" aria-label="Close dialog" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function applyTheme(theme: string) {
  const dark =
    theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  localStorage.setItem('cc-theme', theme);
}
export function ThemeInit() {
  useEffect(() => {
    applyTheme(localStorage.getItem('cc-theme') || 'system');
    const media = matchMedia('(prefers-color-scheme: dark)');
    const update = () => {
      if (localStorage.getItem('cc-theme') === 'system') applyTheme('system');
    };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return null;
}

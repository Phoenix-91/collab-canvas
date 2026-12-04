import Link from 'next/link';
export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="CollabCanvas home">
      <svg width="32" height="34" viewBox="0 0 32 34" fill="none" aria-hidden="true">
        <rect x="2" y="3" width="20" height="24" rx="3" stroke="currentColor" strokeWidth="2.5" />
        <rect
          x="10"
          y="10"
          width="20"
          height="21"
          rx="3"
          fill="var(--bg)"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <path d="M10 20h12V10" stroke="#635BFF" strokeWidth="3" />
      </svg>
      <span>
        collabcanvas<span className="logo-dot">.</span>
      </span>
    </Link>
  );
}

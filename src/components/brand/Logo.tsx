/** The MyReport mark: a tick on an inked square. It follows the theme, so it reads on paper and on the dark theme. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect width="64" height="64" rx="16" style={{ fill: 'var(--fill)' }} />
      <path
        d="M19 33.5l9 9 17-19"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ stroke: 'var(--on-fill)' }}
      />
    </svg>
  );
}

/** The wordmark, set in the Wrapped faces: "my" in italic serif, "Report" in Bricolage. */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`}>
      <em>my</em>Report
    </span>
  );
}

/** The MyReport mark: a report page with a bar chart and a tick. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id="mr-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#5b21b6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#mr-logo-g)" />
      <path
        d="M20 14h17l9 9v25a3 3 0 0 1-3 3H20a3 3 0 0 1-3-3V17a3 3 0 0 1 3-3z"
        fill="#fff"
        fillOpacity=".22"
        stroke="#fff"
        strokeOpacity=".75"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M37 14v6a3 3 0 0 0 3 3h6" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinejoin="round" />
      <rect x="23" y="34" width="4" height="8" rx="1.5" fill="#fff" fillOpacity=".85" />
      <rect x="30" y="29" width="4" height="13" rx="1.5" fill="#fff" fillOpacity=".85" />
      <path d="M36 41.5l5 5 10-11" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <span className="row" style={{ gap: 10 }}>
      <LogoMark size={size} />
      <span className="brand-name">MyReport</span>
    </span>
  );
}

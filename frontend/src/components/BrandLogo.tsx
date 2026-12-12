export function BrandLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#18181B" />
          <stop offset="100%" stopColor="#09090B" />
        </linearGradient>
        <linearGradient id="accentGrad" x1="12" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="50%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="sparkleGrad" x1="40" y1="8" x2="56" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#A5B4FC" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="url(#bgGrad)"
        stroke="#27272A"
        strokeWidth="2"
      />

      <ellipse
        cx="28"
        cy="21"
        rx="14"
        ry="5.5"
        stroke="url(#accentGrad)"
        strokeWidth="2.75"
        fill="#6366F1"
        fillOpacity="0.12"
      />

      <path
        d="M14 21V33C14 36.04 20.27 38.5 28 38.5C30.4 38.5 32.65 38.26 34.6 37.84"
        stroke="url(#accentGrad)"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
      <path
        d="M14 33V44C14 47.04 20.27 49.5 28 49.5C30.1 49.5 32.1 49.32 33.9 49"
        stroke="url(#accentGrad)"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
      <path
        d="M42 21V29"
        stroke="url(#accentGrad)"
        strokeWidth="2.75"
        strokeLinecap="round"
      />

      <rect x="37" y="42" width="4" height="8" rx="1.5" fill="#818CF8" />
      <rect x="43" y="37" width="4" height="13" rx="1.5" fill="#6366F1" />
      <rect x="49" y="32" width="4" height="18" rx="1.5" fill="#38BDF8" />

      <path
        d="M48 11L49.7 15.3L54 17L49.7 18.7L48 23L46.3 18.7L42 17L46.3 15.3L48 11Z"
        fill="url(#sparkleGrad)"
      />
    </svg>
  );
}

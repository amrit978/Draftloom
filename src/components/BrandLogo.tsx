interface BrandLogoProps {
  size?: number;
}

/** Original interlocking woven-D geometric mark for Draftloom. */
export function BrandLogo({ size = 24 }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="4" y="4" width="120" height="120" rx="28" fill="var(--accent)" />
      <path
        d="M47 73 V32 H61 A32 32 0 0 1 61 96 H42.5"
        stroke="var(--accent-ink)"
        strokeWidth="9"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
      <path
        d="M34 41.5 V82 H61 A18 18 0 0 0 61 46 H56.5"
        stroke="var(--accent-ink)"
        strokeWidth="9"
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

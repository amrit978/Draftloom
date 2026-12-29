interface BrandLogoProps {
  size?: number;
}

/** Original woven-node geometric mark for Draftloom. */
export function BrandLogo({ size = 24 }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="2" y="2" width="24" height="24" rx="6" fill="var(--accent)" />
      <path
        d="M8 9.5h12M8 18.5h12M9.5 8v12M18.5 8v12"
        stroke="var(--accent-ink)"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity="0.88"
      />
      <rect x="11.5" y="11.5" width="5" height="5" rx="1" fill="var(--accent-ink)" />
    </svg>
  );
}

/** Ghost Vault mark: a ghost silhouette with a keyhole. Pure SVG, no raster assets. */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M6 28V14.500C6 8.700 10.500 4 16 4s10 4.700 10 10.500V28l-3.300-3-3.350 3L16 25l-3.350 3L9.300 25 6 28Z"
        fill="currentColor"
        opacity="0.14"
      />
      <path
        d="M6 28V14.500C6 8.700 10.500 4 16 4s10 4.700 10 10.500V28l-3.300-3-3.350 3L16 25l-3.350 3L9.300 25 6 28Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="14" r="2.600" fill="currentColor" />
      <path d="M16 15.500v4" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" />
    </svg>
  );
}

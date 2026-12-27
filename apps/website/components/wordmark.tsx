import { useId } from 'react';

/** Reuses the small lettering crop for the header and footer.
 * The day palette drops the dark keyline using the fill's higher brightness.
 */
export function Wordmark() {
  const daylight = useId();

  return (
    <svg
      className="brand-letters"
      viewBox="0 0 353 59"
      aria-hidden
      focusable="false">
      <defs>
        <filter id={daylight} colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="0.76  0     0    -0.06  0
                    0     0.12  0.22  0.04  0
                   -0.4   0     0.93  0.09  0
                    1.5   1.65  0     0    -0.65"
          />
        </filter>
      </defs>
      <image
        href="/images/display/wordmark.webp"
        width="353"
        height="59"
        filter={`url(#${daylight})`}
      />
    </svg>
  );
}

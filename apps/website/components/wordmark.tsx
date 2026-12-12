import { useId } from 'react';

/** Frames the original lettering without the portrait for both logo sizes.
 * The day palette drops the dark keyline using the fill's higher brightness.
 */
export function Wordmark() {
  const daylight = useId();

  return (
    <svg
      className="brand-letters"
      viewBox="632 261 706 118"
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
        href="/images/bubbles-logo-full.webp"
        width="1338"
        height="590"
        filter={`url(#${daylight})`}
      />
    </svg>
  );
}

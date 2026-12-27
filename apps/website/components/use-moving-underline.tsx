'use client';

import type { FocusEvent, PointerEvent, ReactNode } from 'react';

import { useId, useState } from 'react';

import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';

/** Shares a single moving line between the labels of a nav or tab list.
 * Attach groupProps to the list, itemProps(id) to each control and label(id, text) inside.
 * Pointer previews leave selection untouched and return to keyboard focus or the active tab.
 */
export function useMovingUnderline(selected?: string) {
  const layoutId = useId();
  const reduced = useReducedMotion();
  const [hover, setHover] = useState<string>();
  const [focus, setFocus] = useState<string>();
  const current = hover ?? focus ?? selected;

  return {
    groupProps: {
      onPointerLeave: () => setHover(undefined),
      onPointerCancel: () => setHover(undefined),
    },
    itemProps: (id: string) => ({
      // A tab can move under a stationary pointer when the family rearranges.
      onPointerMove: (event: PointerEvent) => {
        if (event.pointerType !== 'touch') setHover(id);
      },
      onFocus: (event: FocusEvent) => {
        if (event.currentTarget.matches(':focus-visible')) {
          setHover(undefined);
          setFocus(id);
        }
      },
      onBlur: () => setFocus(undefined),
    }),
    label: (id: string, text: ReactNode) => (
      <span className="moving-label">
        {text}
        {current === id && (
          <m.span
            aria-hidden
            className="moving-line"
            layoutId={reduced ? undefined : layoutId}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          />
        )}
      </span>
    ),
  };
}

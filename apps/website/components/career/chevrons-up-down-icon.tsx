'use client';

import { useImperativeHandle } from 'react';

import { useAnimation, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';

export type ChevronsUpDownIconHandle = {
  startAnimation: () => void;
  stopAnimation: () => void;
};

export type ChevronsUpDownIconProps = React.ComponentPropsWithoutRef<'svg'> & {
  ref?: React.Ref<ChevronsUpDownIconHandle>;
  duration?: number;
  initiallyOpen?: boolean;
};

/** Exposes the registry chevron animation to its disclosure trigger. */
export function ChevronsUpDownIcon({
  ref,
  duration = 0.3,
  initiallyOpen = false,
  ...props
}: ChevronsUpDownIconProps) {
  const controls = useAnimation();
  const reduceMotion = useReducedMotion();

  useImperativeHandle(ref, () => {
    return {
      startAnimation: () => controls.start('animate'),
      stopAnimation: () => controls.start('normal'),
    };
  });

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}>
      <m.path
        d="M7 15L12 20L17 15"
        variants={{
          normal: {
            d: 'M7 15L12 20L17 15',
          },
          animate: {
            d: 'M7 20L12 15L17 20',
          },
        }}
        initial={initiallyOpen ? 'animate' : 'normal'}
        animate={controls}
        transition={{
          duration: reduceMotion ? 0 : duration,
        }}
      />
      <m.path
        d="M7 9L12 4L17 9"
        variants={{
          normal: {
            d: 'M7 9L12 4L17 9',
          },
          animate: {
            d: 'M7 4L12 9L17 4',
          },
        }}
        initial={initiallyOpen ? 'animate' : 'normal'}
        animate={controls}
        transition={{
          duration: reduceMotion ? 0 : duration,
        }}
      />
    </svg>
  );
}

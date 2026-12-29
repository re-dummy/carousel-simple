import type { ReactNode } from 'react';

const svg = (d: string): ReactNode => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export const ChevronLeft = (): ReactNode => svg('m15 18-6-6 6-6');
export const ChevronRight = (): ReactNode => svg('m9 18 6-6-6-6');
export const PauseIcon = (): ReactNode => svg('M9 5v14M15 5v14');
export const PlayIcon = (): ReactNode => svg('m8 5 11 7-11 7z');

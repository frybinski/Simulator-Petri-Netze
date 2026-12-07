import type { ReactNode } from 'react';

const ICONS = {
  toStart: (
    <>
      <path d="M4 3.5v9" />
      <path d="M12 3.5 6.5 8l5.5 4.5" />
    </>
  ),
  back: <path d="M10 3.5 5 8l5 4.5" />,
  forward: <path d="M6 3.5 11 8l-5 4.5" />,
  toEnd: (
    <>
      <path d="M12 3.5v9" />
      <path d="M4 3.5 9.5 8 4 12.5" />
    </>
  ),
  play: <path d="M5.5 3.4v9.2L13 8z" fill="currentColor" />,
  pause: <path d="M5.5 3.5v9M10.5 3.5v9" strokeWidth="2.5" />,
  load: (
    <>
      <path d="M8 2.5v7.5M5 7l3 3 3-3" />
      <path d="M3 11.5v2h10v-2" />
    </>
  ),
  list: <path d="M3 4h10M3 8h10M3 12h6" />,
  theme: (
    <>
      <circle cx="8" cy="8" r="5.25" />
      <path d="M8 2.75a5.25 5.25 0 0 1 0 10.5z" fill="currentColor" />
    </>
  ),
  panes: (
    <>
      <rect x="2.5" y="3.5" width="11" height="9" rx="1.5" />
      <path d="M9.5 3.5v9" />
    </>
  ),
  fit: <path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3" />,
  zoomIn: (
    <>
      <circle cx="7" cy="7" r="4.25" />
      <path d="M10.2 10.2 13.5 13.5M5 7h4M7 5v4" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="7" cy="7" r="4.25" />
      <path d="M10.2 10.2 13.5 13.5M5 7h4" />
    </>
  ),
  plus: <path d="M8 3.5v9M3.5 8h9" />,
  down: <path d="M4 6l4 4 4-4" />,
  up: <path d="M4 10l4-4 4 4" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  info: (
    <>
      <circle cx="8" cy="8" r="5.75" />
      <path d="M8 7.25v3.5" />
      <path d="M8 5.1v.1" strokeWidth="1.9" />
    </>
  ),
  // Severity of a finding: three shapes, so that it does not hang on colour (UI-09).
  error: (
    <>
      <path d="M5.3 2.5h5.4l2.8 2.8v5.4l-2.8 2.8H5.3l-2.8-2.8V5.3z" />
      <path d="M6 6l4 4M10 6l-4 4" />
    </>
  ),
  warning: (
    <>
      <path d="M8 2.5 14 13H2z" />
      <path d="M8 6.5v3" />
      <path d="M8 11.2v.1" strokeWidth="1.9" />
    </>
  ),
  note: (
    <>
      <circle cx="8" cy="8" r="5.75" />
      <path d="M8 7.25v3.5" />
      <path d="M8 5.1v.1" strokeWidth="1.9" />
    </>
  ),
  /** A speech bubble with two lines: the interview. */
  interview: <path d="M2.75 3.25h10.5v7.5H7.5L4.5 13.25v-2.5H2.75zM5.25 6h5.5M5.25 8.25h3.5" />,
  /** Two sparks: the copilot. */
  copilot: (
    <>
      <path d="M6.5 2.5 7.9 6.1 11.5 7.5 7.9 8.9 6.5 12.5 5.1 8.9 1.5 7.5 5.1 6.1z" />
      <path d="M12 9.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
    </>
  ),
  // The column for the selected element: what it is, and what its figures count.
  place: (
    <>
      <circle cx="8" cy="8" r="5.25" />
      <circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  transition: <rect x="5.25" y="2.5" width="5.5" height="11" rx="1" />,
  chart: <path d="M3.5 13V9M8 13V3.5M12.5 13V6.5" strokeWidth="2" />,
  braces: (
    <>
      <path d="M6 2.75c-1.4 0-1.9.6-1.9 1.8v1.6c0 1-.5 1.85-1.6 1.85 1.1 0 1.6.85 1.6 1.85v1.6c0 1.2.5 1.8 1.9 1.8" />
      <path d="M10 2.75c1.4 0 1.9.6 1.9 1.8v1.6c0 1 .5 1.85 1.6 1.85-1.1 0-1.6.85-1.6 1.85v1.6c0 1.2-.5 1.8-1.9 1.8" />
    </>
  ),
  bolt: <path d="M9 2 4 9h3.5L7 14l5-7H8.5z" />,
  clock: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5v3l2 1.5" />
    </>
  ),
  mean: (
    <>
      <circle cx="8" cy="8" r="4.25" />
      <path d="M3 13 13 3" />
    </>
  ),
  peak: <path d="M3 3.25h10M8 13V6.5M5 9.5l3-3 3 3" />,
  hourglass: <path d="M4.5 2.5h7M4.5 13.5h7M5.5 2.5v2L8 8l2.5-3.5v-2M5.5 13.5v-2L8 8l2.5 3.5v2" />,
  tokens: (
    <>
      <circle cx="5" cy="10" r="1.9" fill="currentColor" stroke="none" />
      <circle cx="11" cy="10" r="1.9" fill="currentColor" stroke="none" />
      <circle cx="8" cy="5" r="1.9" fill="currentColor" stroke="none" />
    </>
  ),
  check: <path d="M3.5 8.5l3 3 6-7" />,
  sliders: (
    <>
      <path d="M2.5 5h4M10.5 5h3M2.5 11h2M8.5 11h5" />
      <circle cx="8.5" cy="5" r="1.75" />
      <circle cx="6.5" cy="11" r="1.75" />
    </>
  ),
  reset: (
    <>
      <path d="M3.5 8a4.5 4.5 0 1 0 1.6-3.4" />
      <path d="M3 2.5v3h3" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {ICONS[name]}
  </svg>
);

/** A button with a symbol only: its name is read out and shown as a tooltip (UI-11). */
export function IconButton({
  icon,
  label,
  primary = false,
  ...rest
}: { icon: IconName; label: string; primary?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`icon-button${primary ? ' primary' : ''}`}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}

/** The mark of the tool: a marked place, a transition, a place. */
export const Brand = () => (
  <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">
    <circle cx="4" cy="8" r="3.25" fill="currentColor" />
    <rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor" />
    <circle cx="18" cy="8" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

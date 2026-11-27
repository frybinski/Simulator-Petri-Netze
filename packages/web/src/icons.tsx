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

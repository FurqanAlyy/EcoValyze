import type { ReactNode } from 'react';

/** Copied from the designs. Drawn on 24 by 24. */
const shapes = {
  overview: (
    <>
      <path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />
    </>
  ),
  submissions: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    </>
  ),
  pickups: (
    <>
      <circle cx="6" cy="18" r="2.25" />
      <circle cx="18" cy="6" r="2.25" />
      <path d="M8.25 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.75" />
    </>
  ),
  payouts: (
    <>
      <rect x="3.5" y="6" width="17" height="12" rx="2" />
      <path d="M3.500 10h17M7 14.500h3" />
    </>
  ),
  inventory: (
    <>
      <path d="M4 8 12 4l8 4v8l-8 4-8-4z" />
      <path d="m4 8 8 4 8-4M12 12v8" />
    </>
  ),
  lots: (
    <>
      <path d="m12 4 8.500 4L12 12 3.500 8z" />
      <path d="m3.500 12 8.500 4 8.500-4M3.500 16l8.500 4 8.500-4" />
    </>
  ),
  auctions: (
    <>
      <path d="M4 6h5v5h5v5h6" />
      <path d="m17 13 3 3-3 3" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8.500h6M9 12.500h6" />
    </>
  ),
  users: (
    <>
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.75 20c.7-3.7 3.6-5.5 7.25-5.5s6.55 1.8 7.25 5.5" />
    </>
  ),
  company: (
    <>
      <path d="M5 20.500V5l8-1.500v17M13 9l6 1.500v10M3.500 20.500h17M8 8.500h2M8 12h2M8 15.500h2" />
    </>
  ),
  heatmap: (
    <>
      <rect x="4" y="4" width="6.500" height="6.500" rx="1" />
      <rect x="13.500" y="4" width="6.500" height="6.500" rx="1" />
      <rect x="4" y="13.500" width="6.500" height="6.500" rx="1" />
      <rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1" />
    </>
  ),
  rates: (
    <>
      <path d="M5 20v-7M12 20V5M19 20v-10" />
    </>
  ),
  logOut: (
    <>
      <path d="M14 7V5.500A1.500 1.500 0 0 0 12.500 4h-6A1.500 1.500 0 0 0 5 5.500v13A1.500 1.500 0 0 0 6.500 20h6a1.500 1.500 0 0 0 1.500-1.500V17M10 12h10M17 9l3 3-3 3" />
    </>
  ),
  upDown: (
    <>
      <path d="m7.500 10 4.500-4.500 4.500 4.500M7.500 14l4.500 4.500 4.500-4.500" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m15.5 15.5 4.5 4.5" />
    </>
  ),
  chevronDown: (
    <>
      <path d="m6 9.5 6 6 6-6" />
    </>
  ),
  close: (
    <>
      <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
    </>
  ),
  check: (
    <>
      <path d="m5.5 12.5 4.25 4.25L18.5 8" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v4.5M12 16h.01" />
    </>
  ),
  download: (
    <>
      <path d="M12 5v11M7.500 11.500 12 16l4.500-4.500M5 19.500h14" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof shapes;

/** Decoration only. What it means is always in the text or label beside it. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: 'none' }}
    >
      {shapes[name]}
    </svg>
  );
}

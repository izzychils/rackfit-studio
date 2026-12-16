const PATHS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  bookmark: 'M7 4.5h10v15l-5-3.6-5 3.6z',
  camera: 'M4 8h3l1.6-2.5h6.8L17 8h3v11H4zM12 16.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  upload: 'M12 15.5V4.5M7.5 8.5L12 4l4.5 4.5M5 15.5V20h14v-4.5',
  figure:
    'M12 7a2.2 2.2 0 1 0 0-4.4A2.2 2.2 0 0 0 12 7zM6.5 10.5c1.6-1 3.4-1.5 5.500-1.500s3.900.5 5.500 1.500M9 9.500V21M15 9.500V21M9 14.500h6',
  rack: 'M3 5.500h18M8 5.500v3l-3.500 3V20h7v-8.500L8 8.500M16 5.500v3l-3.500 3V20h7v-8.500l-3.500-3',
  list: 'M4 5h6.500v6.500H4zM13.500 5H20v6.500h-6.500zM4 14h6.500v5.500H4zM13.500 14H20v5.500h-6.500z',
  flip: 'M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13',
  check: 'M5 12.500l4.500 4.500L19 7.500',
} as const;

export type IconName = keyof typeof PATHS;

/** Decorative by default. The control around it carries the name. */
export function Icon({ name, size = 20, filled = false }: { name: IconName; size?: number; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable={false}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

const paths = {
  down: "M5 9l7 7 7-7",
  right: "M9 5l7 7-7 7",
  left: "M15 5l-7 7 7 7",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  dumbbell: "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12",
  book: "M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11",
  flag: "M6 21V4M6 5h12l-3 4 3 4H6",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  refresh: "M20 5v5h-5M4 19v-5h5M19 10a7.5 7.5 0 00-13-3M5 14a7.5 7.5 0 0013 3",
  warning: "M12 4l9 16H3zM12 10v4M12 17h.01",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  food: "M3 11h18a9 9 0 01-18 0zM9 7V4M14 7V4",
  water: "M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z",
  scale: "M5 4h14v16H5zM9 9a4 4 0 016 0",
  moon: "M20 14A8 8 0 1110 4a7 7 0 0010 10z",
  tick: "M4 4h16v16H4zM8 12.5l3 3 5-6",
  bulb: "M9 18h6M10 21h4M8.5 15a6 6 0 117 0",
  people: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 6M18 14a6.5 6.5 0 013.5 6",
  clipboard: "M5 5h14v16H5zM9 3v4M15 3v4M9 14l2.5 2.5L16 11",
  search: "M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5",
  barcode: "M4 6v12M8 6v12M11 6v12M15 6v12M20 6v12M18 6v12",
  camera: "M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z",
  trash: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13",
  edit: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
} as const;

export type IconName = keyof typeof paths;

/** Simple line icon. Decorative: put the words in the button or its aria-label. */
export function Icon({ name, size = 20, strokeWidth = 2.2, className }: {
  name: IconName; size?: number; strokeWidth?: number; className?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      className={`shrink-0 ${className ?? ""}`}>
      <path d={paths[name]} />
    </svg>
  );
}

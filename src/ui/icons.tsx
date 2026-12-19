const P: Record<string, string> = {
  back: 'M15 5l-7 7 7 7',
  undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 010 12',
  redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 000 12',
  shuffle: 'M3 7h3c5 0 7 10 12 10h3M3 17h3c2 0 3.400-1.600 4.600-3.500M13.400 10.500C14.600 8.600 16 7 18 7h3M18.500 4.500L21 7l-2.500 2.500M18.500 14.500L21 17l-2.500 2.500',
  layout: 'M4 4h7v16H4zM15 4h5v7h-5zM15 15h5v5h-5z',
  format: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4',
  frame: 'M4 4h16v16H4zM8 8h8v8H8z',
  filter: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 4v16M12 8h5.500M12 12h8M12 16h5.500',
  text: 'M5 7V5h14v2M12 5v14M9 19h6',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.500l4.500 4.500L19 7',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
  rotate: 'M19 8a8 8 0 10.8 6M20 3v5h-5',
  flip: 'M12 3v18M8 7l-5 10h5zM16 7l5 10h-5z',
  reset: 'M5 8a8 8 0 11-.8 6M4 3v5h5',
  replace: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9h.01',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  share: 'M12 15V4M8 7l4-4 4 4M7 11H5v10h14V11h-2',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  alignLeft: 'M4 6h16M4 10h10M4 14h16M4 18h10',
  alignCenter: 'M4 6h16M7 10h10M4 14h16M7 18h10',
  alignRight: 'M4 6h16M10 10h10M4 14h16M10 18h10',
  addHome: 'M5 5h14v14H5zM12 9v6M9 12h6',
};

export function Icon({ name, size = 24 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={name === 'more' ? 2.8 : 1.7} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}

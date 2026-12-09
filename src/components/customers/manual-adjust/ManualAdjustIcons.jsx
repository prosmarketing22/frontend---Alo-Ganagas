// Íconos propios del Ajuste Manual (los demás vienen de <UiIcon />)

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true
};

export const SaveIcon = () => (
  <svg {...base}>
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
);

export const UndoIcon = () => (
  <svg {...base} strokeWidth={2.4}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const FlagIcon = () => (
  <svg {...base}>
    <path d="M4 22V4" />
    <path d="M4 4h11l-1.5 4L15 12H4" />
  </svg>
);

export const LayersIcon = () => (
  <svg {...base}>
    <polygon points="12 2 2 7 12 12 22 7 12 2" fill="currentColor" fillOpacity="0.15" />
    <polyline points="2 17 12 22 22 17" />
    <polyline points="2 12 12 17 22 12" />
  </svg>
);

export const DatabaseIcon = () => (
  <svg {...base}>
    <ellipse cx="12" cy="5" rx="8" ry="3" />
    <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
    <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
  </svg>
);

export const PencilIcon = () => (
  <svg {...base}>
    <path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z" />
    <line x1="15" y1="5" x2="19" y2="9" />
  </svg>
);

export const ChevronDownIcon = () => (
  <svg {...base} strokeWidth={2.6}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

export const UsersIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="9" cy="8" r="3.6" /><path d="M2 20c0-3.6 3.1-6 7-6s7 2.4 7 6z" />
    <circle cx="17" cy="9" r="2.8" opacity="0.75" /><path d="M15.5 14.2c3.6-.4 6.5 1.7 6.5 5.8h-4.5c0-2.4-.7-4.3-2-5.8z" opacity="0.75" />
  </svg>
);

export const CheckIcon = () => (
  <svg {...base} strokeWidth={3}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const ClockIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15.5 14" />
  </svg>
);

export const ListIcon = () => (
  <svg {...base}>
    <line x1="9" y1="6" x2="21" y2="6" /><line x1="9" y1="12" x2="21" y2="12" /><line x1="9" y1="18" x2="21" y2="18" />
    <circle cx="4.5" cy="6" r="1.2" fill="currentColor" /><circle cx="4.5" cy="12" r="1.2" fill="currentColor" /><circle cx="4.5" cy="18" r="1.2" fill="currentColor" />
  </svg>
);

export const HistoryIcon = () => (
  <svg {...base}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" />
  </svg>
);

export const TagIcon = () => (
  <svg {...base}>
    <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
    <circle cx="7.5" cy="7.5" r="1.6" fill="currentColor" />
  </svg>
);

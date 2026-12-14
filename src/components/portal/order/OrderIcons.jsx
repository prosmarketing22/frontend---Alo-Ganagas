/**
 * Íconos del flujo "Hacer Pedido" (trazo redondeado, heredan el color del texto).
 */
const PATHS = {
  back: <path d="M19 12H5m6-7-7 7 7 7" />,
  forward: <path d="M5 12h14m-6-7 7 7-7 7" />,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  cart: (
    <>
      <path d="M2.5 3.5h2.6l2.3 11.1a1.8 1.8 0 0 0 1.8 1.4h8.6a1.8 1.8 0 0 0 1.7-1.3l1.9-6.9H6.2" />
      <circle cx="9.5" cy="20" r="1.4" />
      <circle cx="17.5" cy="20" r="1.4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 12.2A2 2 0 0 0 9 21h6a2 2 0 0 0 2-1.8L18 7" />
      <path d="M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" fill="currentColor" stroke="none" />
      <circle cx="12" cy="9.5" r="2.6" fill="#fff" stroke="none" />
    </>
  ),
  truck: (
    <>
      <path d="M2.5 6.5h11v9h-11z" fill="currentColor" stroke="none" />
      <path d="M13.5 9.5h4.2l3 3.4v2.6h-7.2z" fill="currentColor" stroke="none" opacity="0.85" />
      <circle cx="6.5" cy="17" r="2" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17" cy="17" r="2" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
    </>
  ),
  truckOutline: (
    <>
      <path d="M3 7h10v8H3zM13 10h4l3.5 3.5V15H13" />
      <circle cx="7" cy="17" r="1.8" />
      <circle cx="17" cy="17" r="1.8" />
      <path d="M1 10h3M1 13h2" />
    </>
  ),
  wallet: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="currentColor" stroke="none" />
      <path d="M2.5 9.5h19" stroke="#fff" strokeWidth="1.6" />
      <circle cx="12" cy="14" r="2.1" fill="#fff" stroke="none" />
    </>
  ),
  gift: (
    <>
      <rect x="3.5" y="9" width="17" height="11.5" rx="1.5" fill="currentColor" stroke="none" />
      <rect x="2.5" y="7" width="19" height="4" rx="1" fill="currentColor" stroke="none" />
      <path d="M12 7v13.5" stroke="#fff" strokeWidth="1.6" />
      <path d="M12 7c-1.5-3.6-5.6-3.9-5.6-1.6S10 7 12 7zm0 0c1.5-3.6 5.6-3.9 5.6-1.6S14 7 12 7z" />
    </>
  ),
  home: (
    <>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />
    </>
  ),
  clipboard: (
    <>
      <rect x="5" y="4.5" width="14" height="17" rx="2" />
      <path d="M9 4.5V3.5h6v1M9 10h6M9 14h6M9 18h3" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21c.6-4 3.6-6.5 7.5-6.5s6.9 2.5 7.5 6.5" />
    </>
  ),
  userSolid: (
    <>
      <circle cx="12" cy="8" r="4" fill="currentColor" stroke="none" />
      <path d="M4.5 21c.6-4 3.6-6.5 7.5-6.5s6.9 2.5 7.5 6.5z" fill="currentColor" stroke="none" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  bolt: <path d="M13 2.5 4.5 14H12l-1 7.5L19.5 10H12z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.6v.1" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" />
      <path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1.4 1.4 0 0 1 0 2l-6.3 6.3a1.4 1.4 0 0 1-2 0z" />
      <circle cx="8" cy="8" r="1.3" />
    </>
  ),
  box: (
    <>
      <path d="m3.5 7.5 8.5-4 8.5 4v9l-8.5 4-8.5-4z" />
      <path d="m3.5 7.5 8.5 4 8.5-4M12 11.5v9" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3.5 2.5 20h19z" />
      <path d="M12 10v4.5M12 17.2v.1" />
    </>
  ),
  // Balón de gas (sólido) para la etiqueta «BALÓN QUE USAS»
  cylinder: (
    <>
      <path d="M9 2.5h6v3H9z" fill="currentColor" stroke="none" />
      <rect x="5.5" y="5" width="13" height="16.5" rx="4" fill="currentColor" stroke="none" />
      <path d="M9.5 13.3h5" stroke="#fff" strokeWidth="2.2" />
    </>
  ),
  // Círculo sólido con check: el check toma el color que le dé el CSS (por defecto, blanco)
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" />
      <path d="m7.4 12.3 3.1 3.1 6.1-6.4" stroke="#fff" strokeWidth="2.6" />
    </>
  )
};

export const OrderIcon = ({ name, size = 20, strokeWidth = 2, className = '', title }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`of-icon ${className}`}
    aria-hidden={title ? undefined : 'true'}
    role={title ? 'img' : undefined}
  >
    {title && <title>{title}</title>}
    {PATHS[name] || null}
  </svg>
);

export default OrderIcon;

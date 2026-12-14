import '../../styles/components/paymentBrand.css';

const BankGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 9.5 12 4l9 5.5" />
    <path d="M4.5 10h15" />
    <path d="M6 10v7M10 10v7M14 10v7M18 10v7" />
    <path d="M4 20h16" />
  </svg>
);

const ClipboardGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 4V3h6v1" />
    <path d="M8.5 11.5l2 2 4-4" />
    <path d="M8.5 17h7" />
  </svg>
);

const WalletGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="6" width="18" height="13" rx="2.5" />
    <path d="M16 12.5h2" />
    <path d="M3 9.5h18" />
  </svg>
);

/**
 * Ícono de marca del método de pago (Yape, Plin, transferencia, Vale FISE).
 * Mosaico de color con texto o ícono; no reproduce los logotipos oficiales.
 * @param {'sm'|'md'|'lg'} size
 */
export const PaymentBrandIcon = ({ method, size = 'md', className = '' }) => {
  const base = `pay-brand pay-brand--${size} ${className}`;
  switch (method) {
    case 'YAPE':
      return <span className={`${base} pay-brand--yape`} aria-hidden="true"><span className="pay-brand__word">yape</span></span>;
    case 'PLIN':
      return <span className={`${base} pay-brand--plin`} aria-hidden="true"><span className="pay-brand__word">plin</span></span>;
    case 'TRANSFERENCIA':
      return <span className={`${base} pay-brand--bank`} aria-hidden="true"><BankGlyph /></span>;
    case 'VALE_FISE':
    case 'FISE':
      return <span className={`${base} pay-brand--fise`} aria-hidden="true"><ClipboardGlyph /></span>;
    default:
      return <span className={`${base} pay-brand--generic`} aria-hidden="true"><WalletGlyph /></span>;
  }
};

export default PaymentBrandIcon;

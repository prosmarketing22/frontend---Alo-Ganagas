// ============================================================
// IDENTIDAD DEL CLIENTE - Diseño unificado
// La dirección va SIEMPRE primero y destacada (recuadro celeste
// con pin), luego el nombre y después los datos de contacto.
// Facilita ubicar al cliente y la entrega del pedido.
// ============================================================
import '../../styles/components/customerIdentity.css';

export const formatCustomerAddress = (address, district) =>
  [address, district].filter(Boolean).join(' - ');

/**
 * Dirección destacada (pill celeste con pin).
 * @param {string}  address   Dirección
 * @param {string}  district  Distrito (opcional, se agrega con " - ")
 * @param {string}  fallback  Texto si no hay dirección (si se omite, no se renderiza nada)
 * @param {'sm'|'md'|'lg'} size
 * @param {boolean} clamp     Limita a 2 líneas (tooltip con el texto completo)
 */
export const CustomerAddress = ({ address, district, fallback, size = 'md', clamp = true, className = '' }) => {
  const text = formatCustomerAddress(address, district);
  if (!text && !fallback) return null;

  const classes = [
    'customer-address',
    `customer-address--${size}`,
    !text && 'customer-address--empty',
    clamp && 'customer-address--clamp',
    className,
  ].filter(Boolean).join(' ');

  return (
    <span className={classes} title={text || undefined}>
      <svg className="customer-address__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" />
      </svg>
      <span className="customer-address__text">{text || fallback}</span>
    </span>
  );
};

/**
 * Bloque completo: dirección → nombre → detalles (email, teléfono, etc.).
 * @param {ReactNode} name     Nombre (texto o <Link>)
 * @param {Array}     details  Líneas secundarias; se ignoran las vacías
 */
export const CustomerIdentity = ({
  address,
  district,
  addressFallback,
  name,
  details = [],
  size = 'md',
  clamp = true,
  className = '',
}) => (
  <div className={`customer-identity customer-identity--${size} ${className}`.trim()}>
    <CustomerAddress
      address={address}
      district={district}
      fallback={addressFallback}
      size={size}
      clamp={clamp}
    />
    {name && <div className="customer-identity__name">{name}</div>}
    {details.filter(Boolean).map((detail, i) => (
      <div key={i} className="customer-identity__detail">{detail}</div>
    ))}
  </div>
);

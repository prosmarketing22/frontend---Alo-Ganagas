// ============================================================
// GESTIÓN DE ENVASES DEL CLIENTE - Piezas visuales compartidas
// Réplica del diseño de referencia (3.png): banner azul de marca,
// "Devoluciones Pendientes", "Resumen por Tipo de Envase" e
// "Historial de Movimientos". Solo presentación: los datos y las
// acciones (Devolver) llegan por props desde cada vista.
// Lo usan Inventario → Préstamos Clientes y la vista 360 del cliente.
// ============================================================
import { UiIcon } from '../ui/UiIcon';
import { getContainerLabel } from '../../utils/constants';
import brandLogo from '../../assets/logo-cliente.png';
import './LoanManagementPanels.css';

export const isNosDeben = (debtType) => debtType === 'NOS_DEBEN';

/** Flecha "volver" del diseño (←). */
export const BackArrowIcon = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="20" y1="12" x2="4" y2="12" />
    <polyline points="11 5 4 12 11 19" />
  </svg>
);

/** Ícono del envase: balón (cilindro) o bidón de agua. */
export const ContainerIcon = ({ containerType, size = 36 }) => {
  if (containerType === 'BIDON_AGUA') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 2h4" />
        <path d="M10.5 2v2.5L8 7v13a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V7l-2.5-2.5V2" />
        <path d="M12 11.5c-1.2 1.5-1.8 2.5-1.8 3.3a1.8 1.8 0 0 0 3.6 0c0-.8-.6-1.8-1.8-3.3z" />
      </svg>
    );
  }
  return <UiIcon name="cylinder" size={size} strokeWidth={2} />;
};

/** Pill "Nos debe" / "Le debemos". */
export const DebtBadge = ({ debtType, size = 'md' }) => (
  <span className={`lm-debt lm-debt--${isNosDeben(debtType) ? 'nos-deben' : 'debemos'} lm-debt--${size}`}>
    {isNosDeben(debtType) ? 'Nos debe' : 'Le debemos'}
  </span>
);

/** Banner azul "Gestión de Envases del Cliente" con la marca a la derecha. */
export const LoanBanner = ({ title = 'Gestión de Envases del Cliente', onBack, backLabel = 'Volver' }) => (
  <div className="lm-banner">
    <div className="lm-banner__main">
      {onBack && (
        <button type="button" className="lm-banner__back" onClick={onBack} aria-label={backLabel} title={backLabel}>
          <BackArrowIcon size={24} />
        </button>
      )}
      <span className="lm-banner__icon"><UiIcon name="cylinder" size={30} strokeWidth={2.1} /></span>
      <h3 className="lm-banner__title">{title}</h3>
    </div>
    <div className="lm-banner__brand" aria-hidden="true">
      <span className="lm-banner__mark"><img src={brandLogo} alt="" /></span>
      <span className="lm-banner__brand-text">
        <strong>Aló Ganagas</strong>
        <em>Siempre en tu hogar</em>
      </span>
    </div>
  </div>
);

/** Pill "Balón de Gas  +1" con lo pendiente por tipo (+ nos debe / − le debemos). */
export const PendingChip = ({ containerType, debtType, pending }) => (
  <span className="lm-chip">
    <span className="lm-chip__name">{getContainerLabel(containerType)}</span>
    <span className={`lm-chip__qty lm-chip__qty--${isNosDeben(debtType) ? 'nos-deben' : 'debemos'}`}>
      {isNosDeben(debtType) ? '+' : '-'}{pending}
    </span>
  </span>
);

/** Bloque "Total pendiente: N unid." con divisor vertical a la izquierda. */
export const PendingTotal = ({ label, value, settled = false, className = '' }) => (
  <div className={`lm-total ${className}`.trim()}>
    <span className="lm-total__label">{label}</span>
    <span className={`lm-total__value ${settled ? 'lm-total__value--settled' : ''}`}>{value}</span>
  </div>
);

/** Panel con título (ícono + texto), contador opcional y nota en pill. */
export const LoanPanel = ({ icon, title, count, hint, hintPosition = 'inline', tone = 'default', children, className = '' }) => (
  <section className={`lm-panel lm-panel--${tone} ${className}`.trim()}>
    <header className={`lm-panel__head ${hintPosition === 'end' ? 'lm-panel__head--spread' : ''}`}>
      <div className="lm-panel__heading">
        {icon && <span className="lm-panel__icon">{icon}</span>}
        <h4 className="lm-panel__title">{title}</h4>
        {count !== undefined && count !== null && <span className="lm-panel__count">{count}</span>}
        {hint && hintPosition !== 'end' && <span className="lm-panel__hint">{hint}</span>}
      </div>
      {hint && hintPosition === 'end' && <span className="lm-panel__hint">{hint}</span>}
    </header>
    <div className="lm-panel__body">{children}</div>
  </section>
);

/** Columnas PRESTADO / DEVUELTO / PENDIENTE. */
export const LoanStats = ({ prestado, devuelto, pendiente, divided = false }) => (
  <div className={`lm-stats ${divided ? 'lm-stats--divided' : ''}`}>
    <div className="lm-stat">
      <span className="lm-stat__label">Prestado</span>
      <span className="lm-stat__value">{prestado}</span>
    </div>
    <div className="lm-stat">
      <span className="lm-stat__label">Devuelto</span>
      <span className="lm-stat__value">{devuelto}</span>
    </div>
    <div className="lm-stat lm-stat--highlight">
      <span className="lm-stat__label">Pendiente</span>
      <span className="lm-stat__value">{pendiente}</span>
    </div>
  </div>
);

/** Botón morado "Devolver" con ícono de giro. */
export const ReturnButton = ({ onClick, label = 'Devolver', className = '' }) => (
  <button type="button" onClick={onClick} className={`lm-return-btn ${className}`.trim()}>
    <UiIcon name="refresh" size={20} strokeWidth={2.4} />
    <span>{label}</span>
  </button>
);

/**
 * Registro de "Devoluciones Pendientes": envase, fecha, tipo de deuda,
 * prestado / devuelto / pendiente y el botón Devolver siempre visible.
 * @param {ReactNode} extra  Datos adicionales (pedido, almacén, estado...)
 */
export const PendingReturnRow = ({ containerType, debtType, dateLabel, prestado, devuelto, pendiente, extra, onReturn }) => (
  <article className={`lm-pending lm-pending--${isNosDeben(debtType) ? 'nos-deben' : 'debemos'}`}>
    <div className="lm-pending__info">
      <span className="lm-pending__name">{getContainerLabel(containerType)}</span>
      <div className="lm-pending__meta">
        <span className="lm-pending__date">Fecha: {dateLabel}</span>
        <DebtBadge debtType={debtType} />
      </div>
      {extra && <div className="lm-pending__extra">{extra}</div>}
    </div>
    <LoanStats prestado={prestado} devuelto={devuelto} pendiente={pendiente} />
    {onReturn && <ReturnButton onClick={onReturn} />}
  </article>
);

/** Fila de "Resumen por Tipo de Envase". */
export const ContainerSummaryRow = ({ containerType, debtType, prestado, devuelto, pendiente }) => (
  <div className={`lm-summary lm-summary--${isNosDeben(debtType) ? 'nos-deben' : 'debemos'}`}>
    <div className="lm-summary__product">
      <span className="lm-summary__icon"><ContainerIcon containerType={containerType} size={38} /></span>
      <div className="lm-summary__text">
        <span className="lm-summary__name">{getContainerLabel(containerType)}</span>
        <DebtBadge debtType={debtType} size="sm" />
      </div>
    </div>
    <LoanStats prestado={prestado} devuelto={devuelto} pendiente={pendiente} divided />
  </div>
);

/** Mensaje vacío dentro de un panel. */
export const PanelEmpty = ({ children }) => (
  <p className="lm-empty">{children}</p>
);

export default LoanPanel;

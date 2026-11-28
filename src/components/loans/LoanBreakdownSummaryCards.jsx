import { getContainerLabel } from '../../utils/constants';

/**
 * Tarjetas "Nos deben" / "Debemos" con el pendiente desglosado por tipo de envase
 * (balones de gas / bidones de agua). Las usan Préstamos Clientes y Préstamos Proveedores.
 * `summary` = respuesta de GET /customer-loans/summary o /supplier-loans/summary
 * ({ NOS_DEBEN, DEBEMOS } con total_loans, total_pending y by_type).
 */

const GasIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9.5 2h5" />
    <path d="M12 2v3" />
    <rect x="6" y="5" width="12" height="17" rx="5" />
    <path d="M6 12.5h12" />
  </svg>
);

const WaterIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2.5S6 9.1 6 13.5a6 6 0 0 0 12 0C18 9.1 12 2.5 12 2.5z" />
  </svg>
);

const BoxIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="7" width="18" height="14" rx="2" />
    <path d="M3 7l3-4h12l3 4" />
  </svg>
);

// Siempre se muestran ambos envases (aunque estén en 0) y en este orden.
const CONTAINER_TYPES = [
  { key: 'BALON_GAS', label: 'Balones de gas', tone: 'gas', Icon: GasIcon },
  { key: 'BIDON_AGUA', label: 'Bidones de agua', tone: 'water', Icon: WaterIcon }
];

const toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const pluralize = (count, singular, plural) => `${count} ${count === 1 ? singular : plural}`;

const buildBreakdown = (byType = {}) => {
  const known = CONTAINER_TYPES.map((type) => ({
    ...type,
    pending: toNumber(byType[type.key]?.total_pending),
    loans: toNumber(byType[type.key]?.total_loans)
  }));

  const extra = Object.keys(byType)
    .filter((key) => !CONTAINER_TYPES.some((type) => type.key === key))
    .map((key) => ({
      key,
      label: getContainerLabel(key),
      tone: 'other',
      Icon: BoxIcon,
      pending: toNumber(byType[key]?.total_pending),
      loans: toNumber(byType[key]?.total_loans)
    }));

  return [...known, ...extra];
};

const SummaryCard = ({ variant, title, subtitle, icon, data }) => {
  const breakdown = buildBreakdown(data.by_type);
  const totalPending = toNumber(data.total_pending);
  const totalLoans = toNumber(data.total_loans);

  return (
    <div className={`loan-summary-card loan-summary-card--breakdown loan-summary-card--${variant}`}>
      <div className="loan-summary-card__icon">{icon}</div>
      <div className="loan-summary-card__content">
        <h3 className="loan-summary-card__title">{title}</h3>
        <p className="loan-summary-card__subtitle">{subtitle}</p>

        <div className="loan-summary-types">
          {breakdown.map(({ key, label, tone, Icon, pending, loans }) => (
            <div
              key={key}
              className={`loan-summary-type loan-summary-type--${tone}${pending === 0 ? ' loan-summary-type--empty' : ''}`}
            >
              <div className="loan-summary-type__head">
                <span className="loan-summary-type__icon"><Icon /></span>
                <span className="loan-summary-type__label">{label}</span>
              </div>
              <div className="loan-summary-type__value">
                {pending}
                <span className="loan-summary-type__unit">pendientes</span>
              </div>
              <div className="loan-summary-type__meta">
                {pluralize(loans, 'préstamo', 'préstamos')}
              </div>
            </div>
          ))}
        </div>

        <div className="loan-summary-card__total">
          <span>Total pendiente</span>
          <strong>{pluralize(totalPending, 'envase', 'envases')}</strong>
          <span className="loan-summary-card__total-sep" aria-hidden="true">·</span>
          <span>{pluralize(totalLoans, 'préstamo', 'préstamos')}</span>
        </div>
      </div>
    </div>
  );
};

const NosDebenIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="9 11 12 14 22 4"></polyline>
    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
  </svg>
);

const DebemosIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10"></circle>
    <line x1="15" y1="9" x2="9" y2="15"></line>
    <line x1="9" y1="9" x2="15" y2="15"></line>
  </svg>
);

const EMPTY = { total_loans: 0, total_pending: 0, by_type: {} };

export const LoanBreakdownSummaryCards = ({ summary, loading, nosDeben, debemos }) => {
  if (loading) {
    return (
      <div className="loan-summary">
        <div className="loan-summary-grid">
          <div className="loan-summary-card loan-summary-card--loading">
            <div className="loan-summary-loading">Cargando...</div>
          </div>
          <div className="loan-summary-card loan-summary-card--loading">
            <div className="loan-summary-loading">Cargando...</div>
          </div>
        </div>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  return (
    <div className="loan-summary">
      <div className="loan-summary-grid">
        <SummaryCard
          variant="nos-deben"
          title={nosDeben.title}
          subtitle={nosDeben.subtitle}
          data={summary.NOS_DEBEN || EMPTY}
          icon={<NosDebenIcon />}
        />
        <SummaryCard
          variant="debemos"
          title={debemos.title}
          subtitle={debemos.subtitle}
          data={summary.DEBEMOS || EMPTY}
          icon={<DebemosIcon />}
        />
      </div>
    </div>
  );
};

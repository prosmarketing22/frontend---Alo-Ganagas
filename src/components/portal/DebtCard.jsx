import './DebtCard.css';

// Íconos del diseño 2.png: moneda dorada, balón de gas rojo y botellón azul
const MoneyIcon = () => (
  <svg className="debt-card__svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="debt-card-coin" x1="0.15" y1="0.1" x2="0.85" y2="0.95">
        <stop offset="0" stopColor="#FFD983" />
        <stop offset="1" stopColor="#FFB023" />
      </linearGradient>
    </defs>
    <circle cx="12" cy="12" r="10.3" fill="url(#debt-card-coin)" stroke="#F7930C" strokeWidth="1.6" />
    <circle cx="12" cy="12" r="7.5" fill="#FFF1D2" opacity="0.45" />
    <path d="M12 6.6v10.8" stroke="#EE8A00" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M14.6 9.4c-.32-.85-1.3-1.42-2.6-1.42-1.55 0-2.62.78-2.62 1.86 0 1.17 1.1 1.58 2.62 1.9 1.55.34 2.66.8 2.66 2 0 1.1-1.1 1.88-2.66 1.88-1.34 0-2.36-.58-2.68-1.5" stroke="#EE8A00" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const GasBalloonIcon = () => (
  <svg className="debt-card__svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M10.1 14.4v5.7a1.4 1.4 0 001.4 1.4h1a1.4 1.4 0 001.4-1.4v-5.7" fill="#FFE3E3" stroke="#F11C1C" strokeWidth="2" strokeLinejoin="round" />
    <circle cx="12" cy="8.7" r="6.5" fill="#FFE3E3" stroke="#F11C1C" strokeWidth="2" />
    <circle cx="12" cy="8.7" r="2.1" fill="#E81414" />
  </svg>
);

const WaterJugIcon = () => (
  <svg className="debt-card__svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="8.4" y="2.4" width="7.2" height="3.6" rx="1.2" fill="#E1EEFF" stroke="#1673F5" strokeWidth="1.8" />
    <path d="M8.6 6h6.8a3 3 0 013 3v10a2.6 2.6 0 01-2.6 2.6H8.2A2.6 2.6 0 015.6 19V9a3 3 0 013-3z" fill="#E1EEFF" stroke="#1673F5" strokeWidth="1.8" />
    <path d="M5.6 10.2h12.8" stroke="#1673F5" strokeWidth="1" opacity="0.25" />
    <path d="M12 16.4l-1.75-1.62a1.12 1.12 0 011.6-1.56l.15.15.15-.15a1.12 1.12 0 011.6 1.56z" fill="#1673F5" />
  </svg>
);

const ChevronRight = () => (
  <svg className="debt-card__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

export const DebtCard = ({
  pendingDebt = 0,
  pendingGasBalloons = 0,
  pendingWaterContainers = 0,
  onItemClick
}) => {
  const hasDebt = pendingDebt > 0 || pendingGasBalloons > 0 || pendingWaterContainers > 0;

  const items = [
    {
      key: 'money',
      icon: <MoneyIcon />,
      label: 'Deudas en dinero',
      value: `S/ ${pendingDebt.toFixed(2)}`,
      hasAlert: pendingDebt > 0
    },
    {
      key: 'gas',
      icon: <GasBalloonIcon />,
      label: 'Balones de gas',
      value: `${pendingGasBalloons} ${pendingGasBalloons === 1 ? 'unidad' : 'unidades'}`,
      hasAlert: pendingGasBalloons > 0
    },
    {
      key: 'water',
      icon: <WaterJugIcon />,
      label: 'Botellones de agua',
      value: `${pendingWaterContainers} ${pendingWaterContainers === 1 ? 'unidad' : 'unidades'}`,
      hasAlert: pendingWaterContainers > 0
    }
  ];

  return (
    <div className={`debt-card ${hasDebt ? 'debt-card--has-debt' : 'debt-card--no-debt'}`}>
      <div className="debt-card__header">
        <h3 className="debt-card__title">
          {hasDebt ? 'Tienes pendientes' : 'Sin deudas pendientes'}
        </h3>
      </div>

      <div className="debt-card__content">
        {items.map((item) => (
          <button
            key={item.key}
            className="debt-card__item"
            onClick={() => onItemClick?.(item.key)}
            type="button"
          >
            <div className="debt-card__item-icon">
              {item.icon}
            </div>
            <span className="debt-card__item-label">{item.label}</span>
            <span className={`debt-card__item-value${item.hasAlert ? ' debt-card__item-value--alert' : ''}`}>
              {item.value}
            </span>
            <ChevronRight />
          </button>
        ))}
      </div>

      {hasDebt && (
        <p className="debt-card__note">
          Recuerda devolver los envases en tu proximo pedido
        </p>
      )}
    </div>
  );
};

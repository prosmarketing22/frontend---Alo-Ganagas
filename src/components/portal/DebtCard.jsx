import './DebtCard.css';

// Íconos del diseño 1.png: moneda dorada, balón GLP azul y dos botellones
const MoneyIcon = () => (
  <svg className="debt-card__svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="debt-card-coin" x1="0.2" y1="0.05" x2="0.8" y2="0.95">
        <stop offset="0" stopColor="#ffe066" />
        <stop offset="0.55" stopColor="#ffc21a" />
        <stop offset="1" stopColor="#f7a600" />
      </linearGradient>
    </defs>
    <circle cx="12" cy="12" r="11.4" fill="url(#debt-card-coin)" />
    <circle cx="12" cy="12" r="10.6" stroke="#f2a200" strokeWidth="0.9" opacity="0.7" />
    <path d="M12 5.6v12.8" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
    <path d="M15.2 8.9c-.42-1.02-1.6-1.68-3.15-1.68-1.86 0-3.1.94-3.1 2.2 0 1.4 1.3 1.88 3.1 2.27 1.86.4 3.2.96 3.2 2.4 0 1.3-1.32 2.24-3.2 2.24-1.6 0-2.84-.7-3.22-1.8" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

const GasBalloonIcon = () => (
  <svg className="debt-card__svg debt-card__svg--gas" viewBox="0 0 22 27" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="debt-card-glp" x1="0" y1="0" x2="1" y2="0.6">
        <stop offset="0" stopColor="#3b86ff" />
        <stop offset="0.6" stopColor="#1560f0" />
        <stop offset="1" stopColor="#0a44c8" />
      </linearGradient>
    </defs>
    <path d="M6.6 6.2V3.4a2.1 2.1 0 012.1-2.1h4.6a2.1 2.1 0 012.1 2.1v2.8" stroke="#1a5ee8" strokeWidth="2.1" />
    <rect x="1" y="5.6" width="20" height="20.9" rx="5" fill="url(#debt-card-glp)" />
    <path d="M3.2 8.6h15.6" stroke="#7fb2ff" strokeWidth="0.8" opacity="0.6" />
    <text x="11" y="15.6" textAnchor="middle" fontSize="5.9" fontWeight="800" fill="#ffffff" letterSpacing="0.1">GLP</text>
    <path d="M11 17.7l1 2 2.2.32-1.6 1.55.38 2.2L11 22.7l-1.98 1.07.38-2.2-1.6-1.55 2.2-.32z" fill="#ffc928" />
  </svg>
);

const WaterBottle = ({ x }) => (
  <g transform={`translate(${x} 0)`}>
    <rect x="3.1" y="0.6" width="4.8" height="2.6" rx="0.9" fill="#1d7fe6" />
    <path d="M3.6 3.2h3.8v1.7l2.2 1.6c.6.45.95 1.15.95 1.9v13.1a2 2 0 01-2 2H2.45a2 2 0 01-2-2V8.4c0-.75.35-1.45.95-1.9l2.2-1.6z" fill="url(#debt-card-water)" stroke="#3a9cf0" strokeWidth="0.7" />
    <rect x="2.2" y="12" width="6.6" height="4.6" rx="0.8" fill="#ffffff" opacity="0.55" />
    <path d="M4.1 13.6h1.1M5.9 13.6h1.1M4.1 15h2.9" stroke="#2f86e0" strokeWidth="0.8" strokeLinecap="round" />
  </g>
);

const WaterJugIcon = () => (
  <svg className="debt-card__svg debt-card__svg--water" viewBox="0 0 23 24" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="debt-card-water" x1="0" y1="0" x2="1" y2="0.4">
        <stop offset="0" stopColor="#c9edff" />
        <stop offset="0.5" stopColor="#8fd2fb" />
        <stop offset="1" stopColor="#4fb1f2" />
      </linearGradient>
    </defs>
    <WaterBottle x={0.3} />
    <WaterBottle x={11.7} />
  </svg>
);

const ChevronRight = () => (
  <svg className="debt-card__chevron" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="1.4 1.4 6.6 7 1.4 12.6" />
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
            {/* En el celular el divisor empieza en el texto, no bajo el ícono */}
            <span className="debt-card__item-body">
              <span className="debt-card__item-label">{item.label}</span>
              <span className={`debt-card__item-value${item.hasAlert ? ' debt-card__item-value--alert' : ''}`}>
                {item.value}
              </span>
              <ChevronRight />
            </span>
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

import { useNavigate } from 'react-router-dom';
import './BalanceCard.css';

// Monedero azul con moneda dorada "S/" (diseño 1.png, solo móvil)
const WalletArt = () => (
  <svg className="balance-card__art" viewBox="0 0 73 80" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="balance-card-coin" x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0" stopColor="#fff07a" />
        <stop offset="0.45" stopColor="#ffd21a" />
        <stop offset="1" stopColor="#f5a100" />
      </linearGradient>
      <linearGradient id="balance-card-wallet" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0" stopColor="#4a95ff" />
        <stop offset="0.5" stopColor="#1366f6" />
        <stop offset="1" stopColor="#0745c8" />
      </linearGradient>
      <linearGradient id="balance-card-clasp" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3d8cff" />
        <stop offset="1" stopColor="#0a4fd8" />
      </linearGradient>
    </defs>
    {/* Fondo del monedero (abertura donde entra la moneda) */}
    <rect x="3" y="21.5" width="58" height="14" rx="6" fill="#0838b0" />
    {/* Moneda */}
    <circle cx="35" cy="20" r="19.2" fill="url(#balance-card-coin)" stroke="#f0a400" strokeWidth="1.6" />
    <circle cx="35" cy="20" r="14.6" stroke="#f7b500" strokeWidth="1.2" opacity="0.75" />
    <text x="35" y="27.2" textAnchor="middle" fontSize="19" fontWeight="800" fill="#ffffff" letterSpacing="-0.5">S/</text>
    {/* Cuerpo */}
    <rect x="0" y="27" width="64" height="53" rx="10" fill="url(#balance-card-wallet)" />
    <path d="M10 27.6h44a10 10 0 019.4 6.6" stroke="#8cc0ff" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
    {/* Broche */}
    <rect x="45.5" y="45" width="27.5" height="17.5" rx="7.5" fill="url(#balance-card-clasp)" stroke="#0a3fb8" strokeWidth="0.8" />
    <circle cx="55" cy="53.7" r="3.5" fill="#ffd23f" stroke="#e09c00" strokeWidth="0.9" />
  </svg>
);

export const BalanceCard = ({ balance }) => {
  const navigate = useNavigate();
  const formattedBalance = Number(balance || 0).toFixed(2);

  return (
    <div className="balance-card">
      <div className="balance-card__header">
        <div className="balance-card__icon">
          <svg className="balance-card__svg-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="10.4" stroke="currentColor" strokeWidth="1.7" />
            <path d="M12 6.2v11.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M14.9 9.2c-.35-.95-1.45-1.6-2.9-1.6-1.75 0-2.95.88-2.95 2.1 0 1.32 1.25 1.78 2.95 2.15 1.75.38 3 .9 3 2.25 0 1.25-1.25 2.12-3 2.12-1.5 0-2.65-.66-3-1.68" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </div>
        <div className="balance-card__title">Mi Billetera GANAGAS</div>
      </div>
      <WalletArt />
      <div className="balance-card__balance">
        <span className="balance-card__currency">S/</span>
        <span className="balance-card__amount">{formattedBalance}</span>
      </div>
      <div className="balance-card__footer">
        <span className="balance-card__footer-text">
          Saldo disponible para tus próximos pedidos
        </span>
        <button
          className="balance-card__use-btn"
          onClick={() => navigate('/portal/create-order')}
        >
          Usar saldo
        </button>
      </div>
    </div>
  );
};

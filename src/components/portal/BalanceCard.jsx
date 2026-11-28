import { useNavigate } from 'react-router-dom';
import './BalanceCard.css';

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

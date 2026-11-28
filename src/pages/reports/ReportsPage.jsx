import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { subDays, format } from 'date-fns';
import { DateRangePicker } from '../../components/common/DateRangePicker';
import { PaymentBehaviorReport } from '../../components/reports/PaymentBehaviorReport';
import { CreditsReport } from '../../components/reports/CreditsReport';
import { WalletReport } from '../../components/reports/WalletReport';
import { CustomersReport } from '../../components/reports/CustomersReport';
import { SalesReport } from '../../components/reports/SalesReport';
import { PurchaseFrequencyReport } from '../../components/reports/PurchaseFrequencyReport';
import { CustomerProductsReport } from '../../components/reports/CustomerProductsReport';
import { formatDay } from '../../utils/customerProfile';
import '../../styles/components/customers.css';
import '../../styles/components/customerProfile.css';
import '../../styles/components/customerDetail.css';
import './ReportsPage.css';

const REPORTS = [
  { id: 'payment-behavior', icon: '⭐', label: 'Cobranza y comportamiento', Component: PaymentBehaviorReport },
  { id: 'credits', icon: '💳', label: 'Créditos y pagos', Component: CreditsReport },
  { id: 'wallet', icon: '👛', label: 'Billetera Ganagas', Component: WalletReport },
  { id: 'customers', icon: '👥', label: 'Clientes', Component: CustomersReport },
  { id: 'purchase-frequency', icon: '⏱️', label: 'Frecuencia de compra', Component: PurchaseFrequencyReport },
  { id: 'customer-products', icon: '⭐', label: 'Productos por cliente', Component: CustomerProductsReport },
  { id: 'sales', icon: '📦', label: 'Ventas y pedidos', Component: SalesReport }
];

const defaultRange = () => {
  const today = new Date();
  return { date_from: format(subDays(today, 29), 'yyyy-MM-dd'), date_to: format(today, 'yyyy-MM-dd') };
};

/**
 * Módulo de Reportes (Gerencia). Todas las cifras se calculan al momento desde
 * los registros del aplicativo, filtradas por el rango de fechas elegido.
 */
export const ReportsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [range, setRange] = useState(defaultRange);
  const [refreshKey, setRefreshKey] = useState(0);

  const activeId = REPORTS.some((r) => r.id === searchParams.get('report')) ? searchParams.get('report') : REPORTS[0].id;
  const active = REPORTS.find((r) => r.id === activeId);
  const ActiveReport = active.Component;

  const handleRangeChange = ({ startDate, endDate }) => {
    // Al limpiar el selector se vuelve a los últimos 30 días (los reportes siempre tienen un rango)
    setRange(startDate && endDate ? { date_from: startDate, date_to: endDate } : defaultRange());
  };

  return (
    <div className="customers-page">
      <div className="customers-container">
        <div className="cp-page-header">
          <div className="cp-page-title">
            <span className="cp-page-icon">📊</span>
            <div>
              <h1>Reportes</h1>
              <p>Indicadores reales del negocio, calculados con cada registro del aplicativo.</p>
            </div>
          </div>
          <div className="rp-header-actions">
            <div className="rp-range">
              <span className="rp-range-label">Periodo</span>
              <DateRangePicker startDate={range.date_from} endDate={range.date_to} onChange={handleRangeChange} align="right" />
            </div>
            <button type="button" className="cp-btn cp-btn--outline" onClick={() => setRefreshKey((k) => k + 1)} title="Volver a calcular con los datos más recientes">
              ⟳ Actualizar
            </button>
            <Link to="/profit-reports" className="cp-btn cp-btn--ghost">💹 Utilidad</Link>
          </div>
        </div>

        <nav className="cd-tabs" role="tablist">
          {REPORTS.map((report) => (
            <button
              key={report.id}
              type="button"
              role="tab"
              aria-selected={report.id === activeId}
              className={`cd-tab ${report.id === activeId ? 'cd-tab--active' : ''}`}
              onClick={() => setSearchParams({ report: report.id }, { replace: true })}
            >
              <span aria-hidden="true">{report.icon}</span> {report.label}
            </button>
          ))}
        </nav>

        <p className="rp-period-note">
          📅 Del {formatDay(range.date_from)} al {formatDay(range.date_to)} · hora de Lima
        </p>

        <ActiveReport range={range} refreshKey={refreshKey} onRangeChange={setRange} />
      </div>
    </div>
  );
};

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { reportService } from '../../services/reportService';
import { useCustomerApi } from '../../hooks/useApi/useCustomerApi';
import { ComboBoxCliente } from '../common/ComboBoxCliente';
import { CustomerAddress } from '../common/CustomerIdentity';
import { AlertToast } from '../common/AlertToast';
import { UiIcon } from '../ui';
import { useReport } from './useReport';
import { exportWalletReport } from './exportWalletReport';
import { ReportLoading, ReportError, ReportPager, colorFor } from './ReportStates';
import { ChartCard, KpiCard, PeriodBarChart, DonutChart, RankingBars, SERIES_COLORS, formatMoneyCompact } from './ReportCharts';
import { useDebounce } from '../../hooks/useDebounce';
import {
  BONUS_TYPE_LABELS,
  formatCurrency,
  formatDate,
  formatNumber,
  formatTime
} from '../../utils/customerProfile';
import '../../styles/components/ui.css'; // .ui-row-hover: resaltado de fila al pasar el mouse

const BONUS_ORDER = ['BONO_ARRANQUE', 'BONO_REFERIDO', 'BONO_10_REFERIDOS', 'BONO_MANTENIMIENTO', 'BONO_LEALTAD', 'AJUSTE_MANUAL'];

/**
 * Reporte de la Billetera Ganagas: saldo en circulación, bonos otorgados vs
 * canjeados, tipos de bono y clientes con más saldo.
 * El filtro de cliente acota todo el reporte (indicadores, gráficos y movimientos)
 * y "Exportar Excel" descarga el resumen y todos los movimientos con los filtros aplicados.
 */
export const WalletReport = ({ range, refreshKey }) => {
  const navigate = useNavigate();
  const { getCustomerList } = useCustomerApi();
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);
  const debouncedSearch = useDebounce(search, 300);
  const { data, loading, error } = useReport(
    reportService.getWallet,
    { ...range, type, search: debouncedSearch, customer_id: customerId || '', page, limit: 15 },
    refreshKey
  );

  // Clientes del filtro (incluye inactivos: el reporte es histórico)
  useEffect(() => {
    getCustomerList({ include_inactive: true })
      .then((list) => setClientes(list || []))
      .catch(() => setClientes([]));
  }, [getCustomerList]);

  const changeCustomer = (id) => { setCustomerId(id || null); setPage(1); };

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await reportService.getWallet({
        ...range, type, search: debouncedSearch, customer_id: customerId || '', all: 'true'
      });
      exportWalletReport(response.data, { type, search: debouncedSearch });
    } catch (err) {
      setToast({ type: 'error', title: 'Error al exportar', errors: [err.message || 'No se pudo generar el archivo.'] });
    } finally {
      setExporting(false);
    }
  };

  if (error) return <ReportError message={error} />;
  if (!data) return <ReportLoading />;

  const { kpis, series, by_type: byType, top_balances: topBalances, top_earners: topEarners, movements, customer } = data;
  const selectedCustomer = customerId ? customer : null;
  const earnedByType = byType.filter((t) => t.earned > 0);
  const openWallet = (item) => navigate(`/customers/${item.id}?tab=wallet`);

  return (
    <div className={`rp-report ${loading ? 'rp-report--refreshing' : ''}`}>
      {selectedCustomer && (
        <div className="rp-wallet-customer">
          <div className="rp-wallet-customer__info">
            <span className="rp-wallet-customer__label">Billetera de</span>
            <CustomerAddress address={selectedCustomer.address} district={selectedCustomer.district} size="sm" />
            <Link to={`/customers/${selectedCustomer.id}?tab=wallet`} className="rp-wallet-customer__name">
              {selectedCustomer.full_name}
            </Link>
            {selectedCustomer.phone && <span className="cp-muted">{selectedCustomer.phone}</span>}
          </div>
          <button type="button" className="cp-btn cp-btn--outline" onClick={() => changeCustomer(null)}>
            ✕ Ver todos los clientes
          </button>
        </div>
      )}

      <div className="rp-kpis">
        {selectedCustomer ? (
          <KpiCard icon="💼" tone="good" label="Saldo disponible (hoy)" value={formatCurrency(kpis.circulating)} hint="Saldo actual del cliente" />
        ) : (
          <KpiCard icon="💼" tone="good" label="Saldo en circulación (hoy)" value={formatCurrency(kpis.circulating)} hint={`${kpis.customers_with_balance} cliente(s) con saldo`} />
        )}
        <KpiCard icon="🏅" tone="info" label="Bonos otorgados" value={formatCurrency(kpis.earned)} hint="En el periodo" />
        <KpiCard icon="🛍️" tone="violet" label="Bonos utilizados" value={formatCurrency(kpis.used)} hint={`${kpis.customers_redeeming} cliente(s) canjearon`} />
        <KpiCard icon="📊" tone="warning" label="Neto del periodo" value={formatCurrency(kpis.net)} hint="Otorgado − utilizado" />
        <KpiCard icon="🔁" tone="info" label="Movimientos" value={formatNumber(kpis.movements)} />
      </div>

      <ChartCard title="Bonos otorgados vs utilizados" subtitle="Montos por periodo" empty={series.every((s) => s.earned + s.used === 0)}>
        <PeriodBarChart
          data={series}
          granularity={data.range.granularity}
          series={[
            { key: 'earned', label: 'Otorgados', color: SERIES_COLORS[0] },
            { key: 'used', label: 'Utilizados', color: SERIES_COLORS[1] }
          ]}
        />
      </ChartCard>

      <div className="rp-grid rp-grid--3">
        <ChartCard title="Bonos otorgados por tipo" empty={earnedByType.length === 0}>
          <DonutChart
            data={earnedByType.map((t) => ({
              key: t.bonus_type, label: BONUS_TYPE_LABELS[t.bonus_type] || t.bonus_type,
              value: t.earned, color: colorFor(t.bonus_type, BONUS_ORDER, SERIES_COLORS)
            }))}
            formatValue={formatCurrency}
            centerValue={formatMoneyCompact(kpis.earned)}
            centerLabel="otorgado"
            height={190}
          />
        </ChartCard>
        <ChartCard title="Clientes con más saldo" subtitle="Saldo disponible hoy" empty={topBalances.length === 0}>
          <RankingBars data={topBalances.map((c) => ({ id: c.id, label: c.full_name, value: c.balance }))} color={SERIES_COLORS[2]} onSelect={openWallet} />
        </ChartCard>
        <ChartCard title="Más bonos ganados en el periodo" empty={topEarners.length === 0}>
          <RankingBars
            data={topEarners.map((c) => ({ id: c.id, label: c.full_name, value: c.earned, sub: `Utilizó ${formatCurrency(c.used)}` }))}
            color={SERIES_COLORS[0]}
            onSelect={openWallet}
          />
        </ChartCard>
      </div>

      <ChartCard
        title="Movimientos de la billetera"
        subtitle="Cada bono ganado o utilizado, con el saldo del cliente en ese momento"
        className="rp-wallet-movements"
        actions={(
          <button
            type="button"
            className="cp-btn cp-btn--outline rp-export-btn"
            onClick={handleExport}
            disabled={exporting || movements.pagination.total === 0}
            title={movements.pagination.total === 0 ? 'No hay movimientos para exportar' : 'Descargar los datos en Excel con los filtros aplicados'}
          >
            <UiIcon name="fileSpreadsheet" size={16} />
            {exporting ? 'Exportando...' : 'Exportar Excel'}
          </button>
        )}
      >
        <div className="rp-table-filters rp-movements-toolbar">
            <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label="Tipo de movimiento">
              <option value="">Todos los movimientos</option>
              <option value="earned">Bonos ganados</option>
              <option value="used">Bonos utilizados</option>
            </select>
            <div className="rp-customer-filter">
              <ComboBoxCliente
                clientes={clientes}
                value={customerId}
                onChange={changeCustomer}
                placeholder="Todos los clientes"
                size="sm"
                icon="user"
                showDocument={false}
              />
            </div>
            <input className="rp-search" type="search" placeholder="N° pedido o detalle..." value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Buscar por N° de pedido o detalle" />
        </div>
        <div className="cd-table-wrap">
          <table className="cd-table ui-row-hover">
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Cliente</th>
                <th>Tipo</th>
                <th>Detalle</th>
                <th>Origen</th>
                <th className="cp-num">Monto</th>
                <th className="cp-num">Saldo anterior</th>
                <th className="cp-num">Saldo posterior</th>
              </tr>
            </thead>
            <tbody>
              {movements.data.length === 0 && <tr><td colSpan={8} className="cd-table-empty">Sin movimientos para estos filtros.</td></tr>}
              {movements.data.map((m) => {
                const amount = parseFloat(m.amount) || 0;
                const earned = amount >= 0;
                return (
                  <tr key={m.id}>
                    <td>{formatDate(m.date_time_register)}<span className="cp-cell-sub">{formatTime(m.date_time_register)}</span></td>
                    <td><Link to={`/customers/${m.customer_id}?tab=wallet`} className="cd-link">{m.customer_name}</Link></td>
                    <td><span className={`cd-move cd-move--${earned ? 'in' : 'out'}`}>{earned ? '⊕ Ganado' : '⊖ Utilizado'}</span></td>
                    <td>{BONUS_TYPE_LABELS[m.bonus_type] || m.bonus_type}{m.description && <span className="cp-cell-sub">{m.description}</span>}</td>
                    <td>
                      {m.order_id && <Link to={`/orders/${m.order_id}`} className="cd-link">🧾 {m.order_number}</Link>}
                      {!m.order_id && m.related_customer_id && (
                        <Link to={`/customers/${m.related_customer_id}`} className="cd-link">👤 {m.related_customer_name}</Link>
                      )}
                      {!m.order_id && !m.related_customer_id && <span className="cp-muted">—</span>}
                    </td>
                    <td className="cp-num"><strong className={earned ? 'cd-amount--in' : 'cd-amount--out'}>{earned ? '+' : '−'} {formatCurrency(Math.abs(amount))}</strong></td>
                    <td className="cp-num">{formatCurrency(m.previous_balance)}</td>
                    <td className="cp-num"><strong>{formatCurrency(m.new_balance)}</strong></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <ReportPager pagination={movements.pagination} onPage={setPage} label="movimientos" />
      </ChartCard>

      {toast && (
        <AlertToast
          isOpen
          type={toast.type}
          title={toast.title}
          errors={toast.errors}
          duration={5000}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
};

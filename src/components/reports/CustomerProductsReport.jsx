import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { reportService } from '../../services/reportService';
import { useReport } from './useReport';
import { ReportLoading, ReportError } from './ReportStates';
import { ChartCard, KpiCard, RankingBars, SERIES_COLORS } from './ReportCharts';
import { PaymentBehaviorBadge } from '../customers/PaymentBehaviorBadge';
import { ProductThumb, StarIcon } from '../customers/PurchaseHabits';
import { CustomerAddress } from '../common/CustomerIdentity';
import { matchesCustomer } from '../../utils/textSearch';
import { formatCurrency, formatNumber } from '../../utils/customerProfile';
import '../../styles/components/ui.css'; // .ui-row-hover: resaltado de fila al pasar el mouse

const PAGE_SIZE = 15;
const TYPE_FILTERS = [
  { value: 'BALON_GAS', label: '🔥 Balones de gas' },
  { value: 'BIDON_AGUA', label: '💧 Agua' },
  { value: 'ACCESORIO', label: '🔧 Accesorios' },
  { value: 'LIMPIEZA_HOGAR', label: '🧴 Limpieza del hogar' },
  { value: '', label: 'Todos los productos' }
];

/**
 * Qué productos compra más cada cliente (pedidos entregados del periodo):
 * su producto principal con el % de sus compras y los siguientes más comprados.
 */
export const CustomerProductsReport = ({ range, refreshKey }) => {
  const [productType, setProductType] = useState('BALON_GAS');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error } = useReport(reportService.getCustomerProducts, { ...range, product_type: productType }, refreshKey);

  const rows = useMemo(() => {
    // Búsqueda universal (sin tildes ni mayúsculas, palabras en cualquier orden), igual que Clientes
    const list = data?.rows || [];
    return list.filter((r) => matchesCustomer(r, search, r.products.map((p) => p.name)));
  }, [data, search]);

  if (error) return <ReportError message={error} />;
  if (!data) return <ReportLoading />;

  const { kpis, favorites } = data;
  const totalPages = Math.max(Math.ceil(rows.length / PAGE_SIZE), 1);
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className={`rp-report ${loading ? 'rp-report--refreshing' : ''}`}>
      <div className="rp-chips">
        {TYPE_FILTERS.map((option) => (
          <button key={option.value || 'all'} type="button"
            className={`cd-chip-btn ${productType === option.value ? 'is-active' : ''}`}
            onClick={() => { setProductType(option.value); setPage(1); }}>
            {option.label}
          </button>
        ))}
      </div>

      <div className="rp-kpis">
        <KpiCard icon="👥" tone="info" label="Clientes que compraron" value={formatNumber(kpis.customers)} hint="Pedidos entregados en el periodo" />
        <KpiCard icon="📦" tone="neutral" label="Unidades compradas" value={formatNumber(kpis.total_units, 0)} />
        <KpiCard icon="⭐" tone="good" label="Clientes fieles a un producto" value={formatNumber(kpis.loyal_customers)}
          hint="80% o más de sus compras es el mismo producto" />
        <KpiCard icon="🏆" tone="violet" label="Producto preferido"
          value={kpis.top_favorite ? kpis.top_favorite.name : '—'}
          hint={kpis.top_favorite ? `Es el habitual de ${kpis.top_favorite.customers} cliente(s)` : 'Sin compras en el periodo'} />
      </div>

      <ChartCard title="Producto habitual de más clientes" subtitle="Cuántos clientes tienen a cada producto como su compra principal"
        empty={favorites.length === 0}>
        <RankingBars
          data={favorites.map((f) => ({ label: f.name, value: f.customers }))}
          color={SERIES_COLORS[2]}
          formatValue={(v) => `${formatNumber(v)} cliente(s)`}
        />
      </ChartCard>

      <ChartCard
        title="Detalle por cliente"
        subtitle="Producto que más compra cada cliente y sus siguientes · ordenado por unidades"
        actions={(
          <input className="rp-search" type="search" placeholder="Buscar cliente, dirección o producto..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        )}
        empty={rows.length === 0}
        emptyText="No hay compras para estos filtros"
      >
        <div className="cd-table-wrap">
          <table className="cd-table ui-row-hover">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Producto que más compra</th>
                <th>También compra</th>
                <th className="cp-num">Pedidos</th>
                <th className="cp-num">Unidades</th>
                <th className="cp-num">Monto</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => {
                const [top, ...others] = row.products;
                return (
                  <tr key={row.customer_id}>
                    <td className="rp-customer-cell">
                      <CustomerAddress address={row.address} district={row.district} />
                      <Link to={`/customers/${row.customer_id}`} className="cd-link">{row.full_name}</Link>
                      <span className="rp-customer-meta">
                        {row.phone && <span className="cp-cell-sub">{row.phone}</span>}
                        {row.payment_behavior !== 'PUNTUAL' && <PaymentBehaviorBadge behavior={row.payment_behavior} size="sm" short />}
                      </span>
                    </td>
                    <td>
                      {top && (
                        <div className="rp-top-product">
                          <ProductThumb imagePath={top.image_path} name={top.name} size="md" />
                          <div>
                            <strong><StarIcon size={12} /> {top.name}</strong>
                            <span className="cp-cell-sub">
                              {formatNumber(top.units, 0)} u · {top.orders} pedido(s) · {formatCurrency(top.habitual_price)} habitual
                            </span>
                            <span className="rp-share" title={`${top.share_percent}% de sus unidades`}>
                              <span style={{ width: `${Math.min(top.share_percent, 100)}%` }} />
                            </span>
                            <span className="cp-cell-sub">{formatNumber(top.share_percent, 0)}% de sus compras</span>
                          </div>
                        </div>
                      )}
                    </td>
                    <td>
                      {others.length === 0 ? (
                        <span className="cp-muted">Solo compra este producto</span>
                      ) : (
                        <ul className="rp-other-products">
                          {others.map((product) => (
                            <li key={product.product_id}>
                              <ProductThumb imagePath={product.image_path} name={product.name} size="sm" />
                              <span>{product.name}</span>
                              <em>{formatNumber(product.units, 0)} u · {formatNumber(product.share_percent, 0)}%</em>
                            </li>
                          ))}
                          {row.variety > row.products.length && (
                            <li className="cp-muted">+{row.variety - row.products.length} producto(s) más</li>
                          )}
                        </ul>
                      )}
                    </td>
                    <td className="cp-num">{row.orders}</td>
                    <td className="cp-num"><strong>{formatNumber(row.total_units, 0)}</strong></td>
                    <td className="cp-num">{formatCurrency(row.total_amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="cd-pagination">
            <button type="button" className="customers-pagination-btn" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Anterior</button>
            <span>Página {currentPage} de {totalPages} · {rows.length} clientes</span>
            <button type="button" className="customers-pagination-btn" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Siguiente</button>
          </div>
        )}
      </ChartCard>
    </div>
  );
};

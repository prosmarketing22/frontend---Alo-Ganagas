import { CustomerIdentity } from '../common/CustomerIdentity';
import { StatusBadge, TablePagination, UiIcon } from '../ui';
import { formatCurrency, formatDate, formatTime12, pluralize } from '../../utils/formatters';
import { getOrderStatusConfig } from '../../utils/orderLabels';
import { WALLET_KIND_CONFIG, getRewardOriginConfig } from '../../utils/profitLabels';
import { ProfitEmpty, SkeletonRows } from './ProfitStates';

const MOVEMENT_COLUMNS = 8;

const FlowItem = ({ label, value, count, sign, tone, strong = false, caption }) => (
  <div className={`profit-flow__item profit-flow__item--${tone} ${strong ? 'is-strong' : ''}`}>
    <span className="profit-flow__label">{sign && <b>{sign}</b>}{label}</span>
    <span className="profit-flow__value">{formatCurrency(value)}</span>
    {(count !== undefined || caption) && (
      <span className="profit-flow__caption">{caption || pluralize(count, 'movimiento')}</span>
    )}
  </div>
);

/**
 * Bonos Ganagas: movimiento de la billetera (generados, utilizados y saldo pendiente,
 * sin doble deducción), bonos por origen / concepto y el detalle de movimientos.
 */
export const ProfitBonusesPanel = ({ data, pagination, loading = false, onPageChange, onOpenOrder }) => {
  const wallet = data?.wallet;
  const scope = data?.scope_totals;
  const byOrigin = data?.by_origin || [];
  const composition = (data?.composition || []).filter(c => c.kind === 'BONO');
  const movements = data?.movements || [];
  const maxOrigin = Math.max(...byOrigin.map(o => Math.abs(o.net)), 0);
  const showSkeleton = loading && !data;

  return (
    <div className="profit-bonuses">
      <section className="profit-block">
        <header className="profit-block__head">
          <h3 className="profit-block__title">
            <UiIcon name="wallet" size={18} />
            Billetera Ganagas en el período
          </h3>
          <p className="profit-block__note">
            Los bonos se reconocen como costo cuando se <strong>otorgan</strong>. El canje posterior
            del saldo no se vuelve a restar y el saldo pendiente no se cuenta como gasto nuevo.
          </p>
        </header>
        {showSkeleton || !wallet ? (
          <div className="profit-flow profit-flow--loading"><span className="profit-skeleton" /></div>
        ) : (
          <div className="profit-flow">
            <FlowItem label="Saldo inicial" value={wallet.opening} tone="gray" caption="Antes del período" />
            <FlowItem label="Bonos generados" sign="+" value={wallet.generated} count={wallet.generated_count} tone="purple" />
            <FlowItem label="Reversiones y ajustes" sign="−" value={Math.abs(wallet.reversed)} count={wallet.reversed_count} tone="red" />
            <FlowItem label="Bonos utilizados (canje)" sign="−" value={Math.abs(wallet.used)} count={wallet.used_count} tone="sky" />
            <FlowItem label="Reintegros" sign="+" value={wallet.reinstated} count={wallet.reinstated_count} tone="gray" />
            <FlowItem label="Saldo pendiente al cierre" sign="=" value={wallet.closing} tone="blue" strong caption="Por canjear por los clientes" />
          </div>
        )}
      </section>

      <section className="profit-block">
        <header className="profit-block__head">
          <h3 className="profit-block__title">
            <UiIcon name="gift" size={18} />
            Bonos otorgados por origen
          </h3>
          {scope && (
            <p className="profit-block__note">
              Costo del período: <strong>{formatCurrency(scope.net)}</strong>
              {scope.reversed !== 0 && <> (otorgados {formatCurrency(scope.granted)} − reversiones {formatCurrency(Math.abs(scope.reversed))})</>}
              {scope.used_in_sales !== 0 && (
                <> · Saldo canjeado en estas ventas: {formatCurrency(Math.abs(scope.used_in_sales))} (informativo, ya costeado al otorgarse)</>
              )}
            </p>
          )}
        </header>

        <div className="profit-origins">
          {byOrigin.map(origin => {
            const config = getRewardOriginConfig(origin.origin);
            const width = maxOrigin > 0 ? Math.max((Math.abs(origin.net) / maxOrigin) * 100, origin.net ? 4 : 0) : 0;
            return (
              <div key={origin.origin} className={`profit-origin profit-origin--${config.tone}`}>
                <span className="profit-origin__label">{origin.label}</span>
                <span className="profit-origin__value">{formatCurrency(origin.net)}</span>
                <span className="profit-origin__caption">{pluralize(origin.movements, 'movimiento')}</span>
                <span className="profit-origin__bar"><span style={{ width: `${width}%` }} /></span>
              </div>
            );
          })}
        </div>

        {composition.length > 0 && (
          <div className="profit-table-wrap">
            <table className="profit-table profit-table--compact">
              <thead>
                <tr>
                  <th>Tipo de bono</th>
                  <th>Origen</th>
                  <th className="is-num">Movimientos</th>
                  <th className="is-num">Beneficiarios</th>
                  <th className="is-num">Otorgado</th>
                  <th className="is-num">Reversiones</th>
                  <th className="is-num">En ventas del período</th>
                  <th className="is-num">Sin pedido asociado</th>
                  <th className="is-num">Costo neto</th>
                </tr>
              </thead>
              <tbody>
                {composition.map(item => {
                  const origin = getRewardOriginConfig(item.origin);
                  return (
                    <tr key={`${item.concept}-${item.origin}`}>
                      <td><span className="profit-table__name">{item.concept_label}</span></td>
                      <td><StatusBadge tone={origin.tone} size="sm">{origin.label}</StatusBadge></td>
                      <td className="is-num">{item.movements}</td>
                      <td className="is-num">{item.beneficiaries}</td>
                      <td className="is-num">{formatCurrency(item.granted)}</td>
                      <td className="is-num">{formatCurrency(item.reversed)}</td>
                      <td className="is-num">{formatCurrency(item.order_amount)}</td>
                      <td className="is-num">{formatCurrency(item.unattributed_amount)}</td>
                      <td className="is-num profit-amount profit-amount--purple">{formatCurrency(item.net)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="profit-block profit-block--flush">
        <header className="profit-block__head">
          <h3 className="profit-block__title">
            <UiIcon name="list" size={18} />
            Movimientos de la billetera
          </h3>
          <p className="profit-block__note">
            Cliente, importe, fecha, motivo, pedido o referido de origen y estado de cada movimiento.
          </p>
        </header>
        <div className={`profit-table-wrap ${loading && movements.length > 0 ? 'is-refreshing' : ''}`}>
          <table className="profit-table profit-table--movements">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Cliente (beneficiario)</th>
                <th>Tipo de bono</th>
                <th>Origen</th>
                <th>Pedido / referido</th>
                <th>Motivo</th>
                <th className="is-num">Importe</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {showSkeleton && <SkeletonRows columns={MOVEMENT_COLUMNS} />}
              {!showSkeleton && movements.length === 0 && (
                <tr>
                  <td colSpan={MOVEMENT_COLUMNS}>
                    <ProfitEmpty text="No hay movimientos de la billetera con los filtros seleccionados." icon="gift" />
                  </td>
                </tr>
              )}
              {movements.map(m => {
                const kind = WALLET_KIND_CONFIG[m.kind] || WALLET_KIND_CONFIG.BONO;
                const origin = m.origin ? getRewardOriginConfig(m.origin) : null;
                const orderStatus = m.order_status ? getOrderStatusConfig(m.order_status === 'DELETED' ? 'CANCELADO' : m.order_status) : null;
                return (
                  <tr key={m.id} className={!m.active ? 'profit-table__row--muted' : ''}>
                    <td>
                      <span className="profit-table__name">{formatDate(m.registered_at)}</span>
                      <span className="profit-table__sub">{formatTime12(m.registered_at)}</span>
                    </td>
                    <td className="profit-table__customer">
                      <CustomerIdentity
                        address={m.beneficiary_address}
                        district={m.beneficiary_district}
                        name={m.beneficiary_name}
                        size="sm"
                      />
                    </td>
                    <td>
                      <span className="profit-table__name">{m.concept_label}</span>
                      <StatusBadge tone={kind.tone} size="sm" variant="outline">{kind.label}</StatusBadge>
                    </td>
                    <td>{origin ? <StatusBadge tone={origin.tone} size="sm">{origin.label}</StatusBadge> : <span className="profit-table__sub">—</span>}</td>
                    <td>
                      {m.order_number ? (
                        <button type="button" className="profit-link" onClick={() => onOpenOrder({ order_id: m.order_id, order_number: m.order_number })}>
                          #{m.order_number}
                        </button>
                      ) : <span className="profit-table__sub">Sin pedido</span>}
                      {orderStatus && m.order_status !== 'ENTREGADO' && (
                        <span className="profit-table__sub">Pedido {m.order_status === 'DELETED' ? 'eliminado' : orderStatus.label.toLowerCase()}</span>
                      )}
                      {m.related_customer_name && (
                        <span className="profit-table__sub">Referido: {m.related_customer_name}</span>
                      )}
                    </td>
                    <td className="profit-table__reason" title={m.description || ''}><span className="profit-clamp">{m.description || '-'}</span></td>
                    <td className={`is-num profit-amount profit-amount--${m.amount < 0 ? 'negative' : 'positive'}`}>
                      {m.amount > 0 ? '+' : ''}{formatCurrency(m.amount)}
                      {m.attributed && m.share_percent < 100 && (
                        <span className="profit-table__sub">{formatCurrency(m.attributed_amount)} a los productos filtrados</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge tone={m.active ? 'green' : 'gray'} size="sm">
                        {m.active ? 'Vigente' : 'Anulado'}
                      </StatusBadge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <TablePagination pagination={pagination} onPageChange={onPageChange} itemLabel="movimientos" disabled={loading} />
      </section>
    </div>
  );
};

export default ProfitBonusesPanel;

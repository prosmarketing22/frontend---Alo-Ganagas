import { StatusBadge, UiIcon } from '../ui';
import { formatCurrency, formatDate, formatTime12 } from '../../utils/formatters';
import { getCostTypeConfig } from '../../utils/profitLabels';
import { ProfitEmpty, SkeletonRows } from './ProfitStates';

const REGISTER_COLUMNS = 9;
const EXPENSE_COLUMNS = 7;

const REGISTER_STATUS_TONES = {
  ABIERTA: 'blue',
  CERRADA: 'amber',
  APROBADA: 'green',
  OBSERVADA: 'red'
};

/**
 * Otros costos y gastos: gastos de caja de los repartidores, separados en costos
 * variables y gastos operativos, y repartidos en partes iguales entre los pedidos
 * entregados de cada caja.
 */
export const ProfitExpensesPanel = ({ data, loading = false }) => {
  const totals = data?.totals;
  const categories = data?.categories || [];
  const registers = data?.registers || [];
  const expenses = data?.expenses || [];
  const showSkeleton = loading && !data;

  return (
    <div className="profit-expenses">
      <section className="profit-block">
        <header className="profit-block__head">
          <h3 className="profit-block__title">
            <UiIcon name="settings" size={18} />
            Costos variables y gastos operativos
          </h3>
          <p className="profit-block__note">
            Cada gasto de caja se reparte en partes iguales entre los pedidos entregados mientras la caja
            estuvo abierta. El tipo (variable u operativo) se configura en <strong>Configuración › Categorías de Gastos</strong>.
          </p>
        </header>

        <div className="profit-cost-split">
          <div className="profit-cost-split__item profit-cost-split__item--variable">
            <span className="profit-cost-split__label">Costos variables</span>
            <span className="profit-cost-split__value">{formatCurrency(totals?.variable_cost)}</span>
            <span className="profit-cost-split__caption">Asociados a la venta / reparto</span>
          </div>
          <div className="profit-cost-split__item profit-cost-split__item--operating">
            <span className="profit-cost-split__label">Gastos operativos</span>
            <span className="profit-cost-split__value">{formatCurrency(totals?.operating_cost)}</span>
            <span className="profit-cost-split__caption">Gastos generales de operación</span>
          </div>
          <div className="profit-cost-split__item profit-cost-split__item--total">
            <span className="profit-cost-split__label">Total asignado al período</span>
            <span className="profit-cost-split__value">{formatCurrency(totals?.total)}</span>
            <span className="profit-cost-split__caption">
              {totals ? `${totals.registers} cajas · ${totals.records} gastos` : '—'}
              {totals?.unallocated_total > 0 && ` · ${formatCurrency(totals.unallocated_total)} sin pedidos entregados`}
            </span>
          </div>
        </div>

        {categories.length > 0 && (
          <div className="profit-categories">
            {categories.map(category => {
              const type = getCostTypeConfig(category.cost_type);
              return (
                <div key={category.category_id || category.category_name} className="profit-category">
                  <div className="profit-category__head">
                    <span className="profit-category__name">{category.category_name}</span>
                    <StatusBadge tone={type.tone} size="sm">{type.short}</StatusBadge>
                  </div>
                  <span className="profit-category__value">{formatCurrency(category.allocated_amount)}</span>
                  <span className="profit-category__caption">
                    {category.records} {category.records === 1 ? 'gasto' : 'gastos'}
                    {category.registered_amount !== category.allocated_amount &&
                      ` · registrado ${formatCurrency(category.registered_amount)}`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="profit-block profit-block--flush">
        <header className="profit-block__head">
          <h3 className="profit-block__title">
            <UiIcon name="cash" size={18} />
            Prorrateo por caja
          </h3>
        </header>
        <div className="profit-table-wrap">
          <table className="profit-table">
            <thead>
              <tr>
                <th>Caja</th>
                <th>Repartidor</th>
                <th>Periodo abierta</th>
                <th>Estado</th>
                <th className="is-num">Variables</th>
                <th className="is-num">Operativos</th>
                <th className="is-num">Pedidos<br />entregados</th>
                <th className="is-num">Gasto por<br />pedido</th>
                <th className="is-num">Asignado al<br />reporte</th>
              </tr>
            </thead>
            <tbody>
              {showSkeleton && <SkeletonRows columns={REGISTER_COLUMNS} rows={3} />}
              {!showSkeleton && registers.length === 0 && (
                <tr>
                  <td colSpan={REGISTER_COLUMNS}>
                    <ProfitEmpty text="No hay gastos de caja en el período seleccionado." icon="cash" />
                  </td>
                </tr>
              )}
              {registers.map(register => (
                <tr key={`${register.cash_register_id}-${register.allocated}`}>
                  <td><span className="profit-table__name">{register.register_number}</span></td>
                  <td>{register.user_name || '-'}</td>
                  <td>
                    <span className="profit-table__name">{formatDate(register.open_time)} {formatTime12(register.open_time)}</span>
                    <span className="profit-table__sub">
                      {register.close_time ? `hasta ${formatDate(register.close_time)} ${formatTime12(register.close_time)}` : 'Sigue abierta'}
                    </span>
                  </td>
                  <td>
                    <StatusBadge tone={REGISTER_STATUS_TONES[register.register_status] || 'gray'} size="sm">
                      {register.register_status}
                    </StatusBadge>
                  </td>
                  <td className="is-num">{formatCurrency(register.variable_amount)}</td>
                  <td className="is-num">{formatCurrency(register.operating_amount)}</td>
                  <td className="is-num">
                    {register.allocated ? register.delivered_orders : <span className="profit-table__sub">Sin pedidos</span>}
                    {register.allocated && register.scoped_orders !== register.delivered_orders && (
                      <span className="profit-table__sub">{register.scoped_orders} en el reporte</span>
                    )}
                  </td>
                  <td className="is-num">{register.per_order !== null ? formatCurrency(register.per_order) : '—'}</td>
                  <td className="is-num profit-amount profit-amount--teal">{formatCurrency(register.allocated_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {expenses.length > 0 && (
        <section className="profit-block profit-block--flush">
          <header className="profit-block__head">
            <h3 className="profit-block__title">
              <UiIcon name="receipt" size={18} />
              Gastos registrados
            </h3>
          </header>
          <div className="profit-table-wrap">
            <table className="profit-table profit-table--compact">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Caja / repartidor</th>
                  <th>Categoría</th>
                  <th>Tipo</th>
                  <th>Descripción</th>
                  <th className="is-num">Importe</th>
                  <th className="is-num">Por pedido</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map(expense => {
                  const type = getCostTypeConfig(expense.cost_type);
                  return (
                    <tr key={expense.id}>
                      <td>
                        <span className="profit-table__name">{formatDate(expense.expense_date)}</span>
                        <span className="profit-table__sub">{formatTime12(expense.expense_date)}</span>
                      </td>
                      <td>
                        <span className="profit-table__name">{expense.register_number}</span>
                        <span className="profit-table__sub">{expense.user_name}</span>
                      </td>
                      <td>{expense.category_name}</td>
                      <td><StatusBadge tone={type.tone} size="sm">{type.short}</StatusBadge></td>
                      <td className="profit-table__reason" title={expense.description || ''}><span className="profit-clamp">{expense.description || '-'}</span></td>
                      <td className="is-num">{formatCurrency(expense.amount)}</td>
                      <td className="is-num">{expense.per_order !== null ? formatCurrency(expense.per_order) : 'Sin pedidos'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

export default ProfitExpensesPanel;

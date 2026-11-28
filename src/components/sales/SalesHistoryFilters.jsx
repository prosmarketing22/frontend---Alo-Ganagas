import { ComboBoxCliente } from '../common/ComboBoxCliente';
import { ComboBoxProducto } from '../common/ComboBoxProducto';
import { DateRangePicker } from '../common/DateRangePicker';
import {
  FilterPanel,
  FilterField,
  SelectField,
  UiButton,
  UiIcon,
  SmartTooltip
} from '../ui';
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  SALE_TYPE_OPTIONS
} from '../../utils/orderLabels';
import '../../styles/components/salesHistory.css';

// Cliente, producto y rango de fechas más anchos; selects compactos
const FILTERS_TEMPLATE = [
  'minmax(0, 1.3fr)',
  'minmax(0, 1.45fr)',
  'minmax(0, 1.6fr)',
  'minmax(0, 1.05fr)',
  'minmax(0, 1.05fr)',
  'minmax(0, 1.3fr)'
].join(' ');

/**
 * Filtros del historial de ventas. Cada cambio se aplica al instante;
 * "Buscar" vuelve a consultar y "Limpiar Filtros" restablece todo.
 */
export const SalesHistoryFilters = ({
  filters,
  onChange,
  onReset,
  onSearch,
  clientes = [],
  productos = [],
  searching = false
}) => {
  const update = (patch) => onChange({ ...filters, ...patch });

  return (
    <FilterPanel
      className="sales-filters"
      template={FILTERS_TEMPLATE}
      actions={(
        <>
          <UiButton variant="outline" icon="refresh" onClick={onReset}>
            Limpiar Filtros
          </UiButton>
          <UiButton variant="primary" icon="search" onClick={onSearch} loading={searching}>
            Buscar
          </UiButton>
        </>
      )}
    >
      <FilterField label="Buscar cliente" icon="user">
        <ComboBoxCliente
          clientes={clientes}
          value={filters.customer_id}
          onChange={(customerId) => update({ customer_id: customerId || null })}
          placeholder="Todos los clientes"
          size="sm"
          icon="user"
          showDocument={false}
        />
      </FilterField>

      <FilterField label="Producto" optional="(opcional)" icon="box" strong>
        <ComboBoxProducto
          productos={productos}
          value={filters.product_ids}
          onChange={(productIds) => update({ product_ids: productIds })}
          placeholder="Todos los productos"
          size="sm"
          icon="box"
          multiple
        />
      </FilterField>

      {/* Rango de fechas con un solo calendario (mismo selector en toda la app) */}
      <FilterField label="Rango de fechas" icon="calendar">
        <DateRangePicker
          startDate={filters.start_date || ''}
          endDate={filters.end_date || ''}
          onChange={({ startDate, endDate }) => update({ start_date: startDate, end_date: endDate })}
          placeholder="Desde – Hasta"
        />
      </FilterField>

      <FilterField label="Estado Pedido" icon="status" htmlFor="sales-filter-status">
        <SelectField
          id="sales-filter-status"
          value={filters.status}
          onChange={(value) => update({ status: value })}
          placeholder="Todos los estados"
          options={ORDER_STATUS_OPTIONS}
        />
      </FilterField>

      <FilterField label="Estado de Pago" icon="list" htmlFor="sales-filter-payment">
        <SelectField
          id="sales-filter-payment"
          value={filters.payment_status}
          onChange={(value) => update({ payment_status: value })}
          placeholder="Todos los pagos"
          options={PAYMENT_STATUS_OPTIONS}
        />
      </FilterField>

      <FilterField
        label="Tipo de Venta"
        icon="tag"
        htmlFor="sales-filter-sale-type"
        hint={(
          <SmartTooltip
            ariaLabel="Ayuda del tipo de venta"
            maxWidth={260}
            content={(
              <span className="sales-filter-hint">
                Filtra las ventas de balones de gas y botellones de agua:
                <strong> Completo</strong> (con todo el balón / botellón) o
                <strong> Recarga</strong> (solo el contenido, con intercambio del envase).
              </span>
            )}
          >
            <UiIcon name="infoOutline" size={13} />
          </SmartTooltip>
        )}
      >
        <SelectField
          id="sales-filter-sale-type"
          value={filters.sale_type}
          onChange={(value) => update({ sale_type: value })}
          placeholder="Todos los tipos"
          options={SALE_TYPE_OPTIONS}
        />
      </FilterField>
    </FilterPanel>
  );
};

export default SalesHistoryFilters;

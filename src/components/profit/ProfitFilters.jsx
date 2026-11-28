import { useMemo, useState } from 'react';
import { DateRangePicker } from '../common/DateRangePicker';
import { ComboBoxCliente } from '../common/ComboBoxCliente';
import { ComboBoxProducto } from '../common/ComboBoxProducto';
import { SelectField, UiButton, UiIcon } from '../ui';
import { PRODUCT_TYPE_OPTIONS, PROFIT_ORDER_STATUS_OPTIONS } from '../../utils/profitLabels';

/** Filtros adicionales (fila desplegable "Más filtros") */
export const ADVANCED_FILTER_KEYS = [
  'product_ids',
  'balloon_type',
  'customer_id',
  'staff_id',
  'order_status',
  'bonus_concept',
  'reward_origin'
];

const isActive = (value) => (Array.isArray(value) ? value.length > 0 : Boolean(value));

const Field = ({ label, htmlFor, children, className = '' }) => (
  <div className={`profit-filters__field ${className}`}>
    <label className="profit-filters__label" htmlFor={htmlFor}>{label}</label>
    {children}
  </div>
);

const STAFF_ROLE_LABELS = { BASE: 'Base', REPARTIDOR: 'Repartidor' };

/**
 * Filtros del reporte de utilidad (clon de 2.png): Desde · Hasta · Tipo de producto ·
 * Marca · Aplicar Filtros · Limpiar. "Más filtros" despliega producto, tipo de balón,
 * cliente, base / repartidor, estado del pedido, tipo de bono y origen de la recompensa.
 * Los cambios se aplican con "Aplicar Filtros".
 */
export const ProfitFilters = ({
  draft,
  onChange,
  onApply,
  onClear,
  options,
  productos = [],
  clientes = [],
  applying = false,
  dirty = false
}) => {
  const advancedCount = ADVANCED_FILTER_KEYS.filter(key => isActive(draft[key])).length;
  const [showAdvanced, setShowAdvanced] = useState(advancedCount > 0);
  const update = (patch) => onChange({ ...draft, ...patch });

  const brandOptions = useMemo(
    () => (options?.brands || [])
      .filter(brand => !draft.product_type || brand.product_type === draft.product_type)
      .map(brand => ({ value: String(brand.id), label: brand.name })),
    [options, draft.product_type]
  );

  const staffOptions = useMemo(
    () => (options?.staff || []).map(user => ({
      value: String(user.id),
      label: `${user.full_name} · ${STAFF_ROLE_LABELS[user.role_code] || user.role_code}`
    })),
    [options]
  );

  const conceptOptions = useMemo(
    () => (options?.bonus_concepts || []).map(c => ({ value: c.value, label: c.label })),
    [options]
  );

  const originOptions = useMemo(
    () => (options?.reward_origins || []).map(o => ({ value: o.value, label: o.label })),
    [options]
  );

  const balloonOptions = useMemo(
    () => (options?.balloon_types || []).map(type => ({
      value: type,
      label: type.charAt(0) + type.slice(1).toLowerCase()
    })),
    [options]
  );

  const filteredProducts = useMemo(
    () => (draft.product_type ? productos.filter(p => p.product_type === draft.product_type) : productos),
    [productos, draft.product_type]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    onApply();
  };

  return (
    <form className="profit-filters" onSubmit={handleSubmit}>
      <div className="profit-filters__main">
        <DateRangePicker
          variant="split"
          startDate={draft.date_from}
          endDate={draft.date_to}
          onChange={({ startDate, endDate }) => update({ date_from: startDate, date_to: endDate })}
          labelClassName="profit-filters__label"
        />

        <Field label="Tipo de producto" htmlFor="profit-filter-type">
          <SelectField
            id="profit-filter-type"
            value={draft.product_type}
            onChange={(value) => update({ product_type: value, brand_id: '', product_ids: [] })}
            placeholder="Todos los tipos"
            options={PRODUCT_TYPE_OPTIONS}
          />
        </Field>

        <Field label="Marca" htmlFor="profit-filter-brand">
          <SelectField
            id="profit-filter-brand"
            value={draft.brand_id}
            onChange={(value) => update({ brand_id: value })}
            placeholder="Todas las marcas"
            options={brandOptions}
          />
        </Field>

        <div className="profit-filters__actions">
          <UiButton type="submit" variant="primary" loading={applying} className="profit-filters__apply">
            Aplicar Filtros
            {dirty && <span className="profit-filters__dirty" aria-label="Hay cambios sin aplicar" />}
          </UiButton>
          <UiButton variant="outline" onClick={onClear} className="profit-filters__clear">
            Limpiar
          </UiButton>
        </div>
      </div>

      <div className="profit-filters__more-bar">
        <button
          type="button"
          className={`profit-filters__more ${showAdvanced ? 'is-open' : ''}`}
          onClick={() => setShowAdvanced(prev => !prev)}
          aria-expanded={showAdvanced}
        >
          <UiIcon name="sliders" size={14} strokeWidth={2.2} />
          <span>Más filtros</span>
          {advancedCount > 0 && <span className="profit-filters__more-count">{advancedCount}</span>}
          <UiIcon name="chevronRight" size={14} strokeWidth={2.4} className="profit-filters__more-chevron" />
        </button>
        <span className="profit-filters__more-hint">
          Producto, cliente, base o repartidor, estado del pedido, tipo y origen del bono
        </span>
      </div>

      {showAdvanced && (
        <div className="profit-filters__advanced">
          <Field label="Producto" className="profit-filters__field--wide">
            <ComboBoxProducto
              productos={filteredProducts}
              value={draft.product_ids}
              onChange={(ids) => update({ product_ids: ids })}
              placeholder="Todos los productos"
              size="sm"
              icon="box"
              multiple
            />
          </Field>

          <Field label="Tipo de balón" htmlFor="profit-filter-balloon">
            <SelectField
              id="profit-filter-balloon"
              value={draft.balloon_type}
              onChange={(value) => update({ balloon_type: value })}
              placeholder="Todos"
              options={balloonOptions}
            />
          </Field>

          <Field label="Cliente" className="profit-filters__field--wide">
            <ComboBoxCliente
              clientes={clientes}
              value={draft.customer_id}
              onChange={(customerId) => update({ customer_id: customerId || null })}
              placeholder="Todos los clientes"
              size="sm"
              icon="user"
              showDocument={false}
            />
          </Field>

          <Field label="Base o repartidor" htmlFor="profit-filter-staff">
            <SelectField
              id="profit-filter-staff"
              value={draft.staff_id}
              onChange={(value) => update({ staff_id: value })}
              placeholder="Todos"
              options={staffOptions}
            />
          </Field>

          <Field label="Estado del pedido" htmlFor="profit-filter-status">
            <SelectField
              id="profit-filter-status"
              value={draft.order_status}
              onChange={(value) => update({ order_status: value })}
              placeholder="Entregados (ventas)"
              options={PROFIT_ORDER_STATUS_OPTIONS.filter(o => o.value !== 'ENTREGADO')}
            />
          </Field>

          <Field label="Tipo de bono" htmlFor="profit-filter-concept">
            <SelectField
              id="profit-filter-concept"
              value={draft.bonus_concept}
              onChange={(value) => update({ bonus_concept: value })}
              placeholder="Todos los bonos"
              options={conceptOptions}
            />
          </Field>

          <Field label="Origen de la recompensa" htmlFor="profit-filter-origin">
            <SelectField
              id="profit-filter-origin"
              value={draft.reward_origin}
              onChange={(value) => update({ reward_origin: value })}
              placeholder="Todos los orígenes"
              options={originOptions}
            />
          </Field>
        </div>
      )}
    </form>
  );
};

export default ProfitFilters;

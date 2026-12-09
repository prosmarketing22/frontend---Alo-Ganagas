import { useMemo, useState } from 'react';
import { specialPriceManualService } from '../../../services/specialPriceAdjustmentService';
import { useDebounce } from '../../../hooks/useDebounce';
import { CUSTOMER_TYPE_LABELS, formatDateTime } from '../../../utils/customerProfile';
import { UiModal } from '../../ui/UiModal';
import { UiButton } from '../../ui/UiButton';
import { UiIcon } from '../../ui/UiIcon';
import { LineTabs } from '../../ui/LineTabs';
import { TablePagination } from '../../ui/TablePagination';
import { TopScrollContainer } from '../../ui/TopScrollContainer';
import { CustomerAddress } from '../../common/CustomerIdentity';
import { ManualPriceTable } from './ManualPriceTable';
import { useManualList } from './useManualList';
import { exportChanges, exportCustomers, ACTION_LABELS } from './manualAdjustExport';
import { count, money, sameNumber } from './manualAdjustUtils';
import { ListIcon, SaveIcon, UndoIcon } from './ManualAdjustIcons';

const PAGE_SIZE = 25;

const describePrice = (price) => (price === null || price === undefined ? 'Regular' : money(price));

/* ---------- Filtros comunes ---------- */
const Toolbar = ({ search, onSearch, customerType, onCustomerType, productId, onProduct, products, action, onAction, children }) => (
  <div className="spm-filters spm-filters--compact">
    <label className="spm-field">
      <span className="spm-field__label">Buscar cliente</span>
      <span className="spm-search">
        <UiIcon name="search" size={16} />
        <input placeholder="Nombre, DNI, RUC, teléfono o dirección…" value={search} onChange={(e) => onSearch(e.target.value)} />
      </span>
    </label>
    {onCustomerType && (
      <label className="spm-field">
        <span className="spm-field__label">Tipo de cliente</span>
        <select className="spm-select" value={customerType} onChange={(e) => onCustomerType(e.target.value)}>
          <option value="">Todos</option>
          <option value="PERSONA_NATURAL">Persona</option>
          <option value="NEGOCIO">Negocio</option>
        </select>
      </label>
    )}
    <label className="spm-field">
      <span className="spm-field__label">Producto</span>
      <select className="spm-select" value={productId} onChange={(e) => onProduct(e.target.value)}>
        <option value="">Todos los productos</option>
        {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
    {onAction && (
      <label className="spm-field">
        <span className="spm-field__label">Acción</span>
        <select className="spm-select" value={action} onChange={(e) => onAction(e.target.value)}>
          <option value="">Todas</option>
          <option value="MODIFICADO">Modificado</option>
          <option value="CREADO">Precio nuevo</option>
          <option value="RESTAURADO">Deshecho</option>
        </select>
      </label>
    )}
    <div className="spm-filters__actions">{children}</div>
  </div>
);

/* ---------- Clientes actualizados (solo lectura) ---------- */
const UpdatedTable = ({ rows, products, loading, busy, onRestoreRow }) => (
  <div className={`spm-table-shell ${loading ? 'is-loading' : ''}`}>
    <TopScrollContainer className="spm-table-wrap">
      <table className="spm-table spm-table--readonly">
        <thead>
          <tr>
            <th rowSpan={2} className="spm-col-num">#</th>
            <th rowSpan={2} className="spm-col-customer">Cliente (Dirección y Nombre)</th>
            <th rowSpan={2} className="spm-col-center">Grupo</th>
            <th rowSpan={2} className="spm-col-center">Tipo</th>
            {products.length > 0 && <th colSpan={products.length} className="spm-th-products"><span className="spm-th-products__label">Precios especiales actualizados</span></th>}
            <th rowSpan={2}>Actualizado</th>
            <th rowSpan={2} className="spm-col-actions">Acción</th>
          </tr>
          <tr>
            {products.map((p) => (
              <th key={p.id} className="spm-th-product" title={p.name}><span className="spm-th-product__name">{p.name}</span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={6 + products.length} className="spm-empty">{loading ? 'Cargando…' : 'Aún no hay clientes actualizados con estos filtros.'}</td></tr>
          ) : rows.map((row) => (
            <tr key={row.customer_id} className="spm-row is-done">
              <td className="spm-col-num">{row.row_number.toLocaleString('en-US')}</td>
              <td className="spm-col-customer">
                <div className="spm-customer">
                  <CustomerAddress address={row.address} district={row.district} fallback="Sin dirección" size="sm" />
                  <span className="spm-customer__name">{row.full_name}</span>
                </div>
              </td>
              <td className="spm-col-center"><span className="spm-group-pill">G{row.group_number}</span></td>
              <td className="spm-col-center">
                <span className={`spm-type spm-type--${row.customer_type === 'NEGOCIO' ? 'business' : 'person'}`}>
                  {CUSTOMER_TYPE_LABELS[row.customer_type] || 'Persona'}
                </span>
              </td>
              {products.map((p) => {
                const pid = String(p.id);
                const current = row.prices?.[pid] ?? null;
                const changed = row.originals && pid in row.originals && !sameNumber(row.originals[pid], current);
                return (
                  <td key={p.id} className={`spm-col-price spm-readonly-price ${changed ? 'is-changed' : ''}`}>
                    <strong>{current === null ? '—' : money(current)}</strong>
                    {changed && <small>antes {describePrice(row.originals[pid])}</small>}
                  </td>
                );
              })}
              <td className="spm-col-when">
                <span>{formatDateTime(row.updated_at)}</span>
                <small>{row.updated_by_name || 'Usuario'}{row.without_changes ? ' · sin cambios' : ''}</small>
              </td>
              <td className="spm-col-actions">
                <button
                  type="button"
                  className="spm-icon-btn spm-icon-btn--restore"
                  onClick={() => onRestoreRow(row)}
                  disabled={busy}
                  title="Deshacer: volver a los precios anteriores y dejarlo pendiente"
                  aria-label={`Deshacer la actualización de ${row.full_name}`}
                >
                  <UndoIcon />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TopScrollContainer>
  </div>
);

/* ---------- Historial de ajustes ---------- */
const HistoryTable = ({ rows, loading }) => (
  <div className={`spm-table-shell ${loading ? 'is-loading' : ''}`}>
    <TopScrollContainer className="spm-table-wrap">
      <table className="spm-table spm-table--history">
        <thead>
          <tr>
            <th>Fecha y hora</th>
            <th className="spm-col-customer">Cliente (Dirección y Nombre)</th>
            <th>Producto</th>
            <th>Precio anterior</th>
            <th>Precio nuevo</th>
            <th>Diferencia</th>
            <th>Acción</th>
            <th>Usuario</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={8} className="spm-empty">{loading ? 'Cargando…' : 'Aún no hay ajustes registrados con estos filtros.'}</td></tr>
          ) : rows.map((row) => {
            const diff = row.previous_price !== null && row.new_price !== null ? row.new_price - row.previous_price : null;
            return (
              <tr key={row.id} className="spm-row">
                <td className="spm-col-when"><span>{formatDateTime(row.created_at)}</span></td>
                <td className="spm-col-customer">
                  <div className="spm-customer">
                    <CustomerAddress address={row.address} district={row.district} fallback="Sin dirección" size="sm" />
                    <span className="spm-customer__name">{row.customer_name}</span>
                  </div>
                </td>
                <td>{row.product_name}</td>
                <td className="spm-num">{describePrice(row.previous_price)}</td>
                <td className="spm-num"><strong>{describePrice(row.new_price)}</strong></td>
                <td className={`spm-num ${diff > 0 ? 'spm-up' : diff < 0 ? 'spm-down' : ''}`}>
                  {diff === null ? '—' : `${diff >= 0 ? '+' : '−'} ${money(Math.abs(diff))}`}
                </td>
                <td><span className={`spm-action-pill spm-action-pill--${String(row.action || '').toLowerCase()}`}>{ACTION_LABELS[row.action] || row.action}</span></td>
                <td>{row.user_name || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TopScrollContainer>
  </div>
);

/**
 * VER LISTAS: clientes actualizados, pendientes (editables desde la misma tabla)
 * e historial de ajustes del proceso.
 */
export const ManualAdjustLists = ({
  tab,
  onTabChange,
  onClose,
  campaign,
  stats,
  products,
  drafts,
  rowErrors,
  savingIds,
  refreshKey,
  busy,
  onCellChange,
  onSaveRow,
  onRestoreRow,
  onSaveDrafts
}) => {
  const [search, setSearch] = useState('');
  const [customerType, setCustomerType] = useState('');
  const [productId, setProductId] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);
  const debouncedSearch = useDebounce(search, 350);

  const isHistory = tab === 'history';
  const customerParams = {
    status: tab === 'updated' ? 'ACTUALIZADO' : 'PENDIENTE',
    search: debouncedSearch,
    customer_type: customerType,
    page,
    limit: PAGE_SIZE
  };
  const historyParams = { search: debouncedSearch, product_id: productId, action, page, limit: PAGE_SIZE };
  const list = useManualList(isHistory ? 'changes' : 'customers', campaign.id, isHistory ? historyParams : customerParams, refreshKey);
  const visibleProducts = useMemo(
    () => (productId ? products.filter((p) => String(p.id) === String(productId)) : products),
    [products, productId]
  );

  const reset = (setter) => (value) => { setter(value); setPage(1); };

  const changeTab = (value) => {
    setPage(1);
    setAction('');
    setExportError(null);
    onTabChange(value);
  };

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      if (isHistory) {
        const response = await specialPriceManualService.changes(campaign.id, { ...historyParams, page: undefined, limit: undefined, all: 1 });
        exportChanges(response.data || [], 'historial_ajuste_precios');
      } else {
        const response = await specialPriceManualService.customers(campaign.id, { ...customerParams, page: undefined, limit: undefined, all: 1 });
        exportCustomers(response.data || [], visibleProducts, tab === 'updated' ? 'clientes_actualizados' : 'clientes_pendientes');
      }
    } catch (err) {
      setExportError(err.message || 'No se pudo exportar');
    } finally {
      setExporting(false);
    }
  };

  const tabs = [
    { value: 'updated', label: `Clientes actualizados (${count(stats.updated)})`, short: `Actualizados (${count(stats.updated)})` },
    { value: 'pending', label: `Clientes pendientes (${count(stats.pending)})`, short: `Pendientes (${count(stats.pending)})` },
    { value: 'history', label: 'Historial de ajustes', short: 'Historial' }
  ];

  return (
    <UiModal
      open
      onClose={onClose}
      size="xl"
      icon={<ListIcon />}
      title="Listas del ajuste manual"
      subtitle={campaign.name}
      className="spm-lists-modal"
    >
      <LineTabs tabs={tabs} value={tab} onChange={changeTab} ariaLabel="Listas del ajuste" />

      <Toolbar
        search={search}
        onSearch={reset(setSearch)}
        customerType={customerType}
        onCustomerType={isHistory ? null : reset(setCustomerType)}
        productId={productId}
        onProduct={reset(setProductId)}
        products={products}
        action={action}
        onAction={isHistory ? reset(setAction) : null}
      >
        {tab === 'pending' && (
          <button type="button" className="spm-btn spm-btn--save spm-btn--sm" onClick={onSaveDrafts} disabled={drafts.count === 0}>
            <SaveIcon /> Guardar cambios {drafts.count > 0 && <span className="spm-badge">{drafts.count}</span>}
          </button>
        )}
        <UiButton variant="outline" icon="download" onClick={handleExport} loading={exporting}>Exportar</UiButton>
      </Toolbar>

      {tab === 'pending' && (
        <p className="spm-hint">
          Edita aquí los precios de los clientes pendientes de cualquier grupo. Sus precios anteriores se mantienen hasta que guardes.
        </p>
      )}
      {exportError && <div className="sa-message sa-message--error">{exportError}</div>}
      {list.error && <div className="sa-message sa-message--error">{list.error}</div>}

      {tab === 'history' ? (
        <HistoryTable rows={list.rows} loading={list.loading} />
      ) : tab === 'updated' ? (
        <UpdatedTable rows={list.rows} products={visibleProducts} loading={list.loading} busy={busy} onRestoreRow={onRestoreRow} />
      ) : (
        <ManualPriceTable
          rows={list.rows}
          products={visibleProducts}
          drafts={drafts}
          rowErrors={rowErrors}
          savingIds={savingIds}
          showGroup
          loading={list.loading}
          emptyText="¡No quedan clientes pendientes con estos filtros!"
          onCellChange={onCellChange}
          onSaveRow={onSaveRow}
          onRestoreRow={onRestoreRow}
        />
      )}

      <TablePagination
        pagination={list.pagination}
        onPageChange={setPage}
        itemLabel={isHistory ? 'cambios' : 'clientes'}
        disabled={list.loading}
      />
    </UiModal>
  );
};

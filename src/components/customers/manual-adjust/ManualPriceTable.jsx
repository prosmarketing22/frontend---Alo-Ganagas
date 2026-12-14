import { memo, useState } from 'react';
import { TopScrollContainer } from '../../ui/TopScrollContainer';
import { CustomerAddress } from '../../common/CustomerIdentity';
import { WhatsAppLogo } from '../../portal/WhatsAppLogo';
import { buildWhatsAppUrl, formatPhoneDisplay } from '../../../utils/businessHours';
import { CUSTOMER_TYPE_LABELS, formatDateTime } from '../../../utils/customerProfile';
import { cellError } from './useManualDrafts';
import { money, parsePriceInput, priceToInput, sameNumber } from './manualAdjustUtils';
import { CheckIcon, ClockIcon, PencilIcon, SaveIcon, UndoIcon } from './ManualAdjustIcons';

// ============================================================
// Tabla editable de precios especiales por cliente y producto.
// Cada fila se memoriza: escribir en una celda solo vuelve a dibujar esa fila.
// Enter / ↓ baja a la misma columna de la fila siguiente (↑ o Shift+Enter sube),
// Escape devuelve la celda al precio guardado.
// ============================================================

const describeSaved = (price) => (price === null || price === undefined ? 'precio regular' : money(price));

const PriceCell = ({ row, product, text, dirty, error, stale, before, rowIndex, colIndex, onCellChange }) => {
  // Mientras se escribe, el input muestra exactamente lo tecleado
  const [local, setLocal] = useState(null);
  const saved = row.prices?.[product.id] ?? null;
  const shown = local ?? text;

  const move = (event, step) => {
    event.preventDefault();
    const table = event.currentTarget.closest('table');
    table?.querySelector(`[data-cell="${rowIndex + step}:${colIndex}"]`)?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') move(event, event.shiftKey ? -1 : 1);
    else if (event.key === 'ArrowDown') move(event, 1);
    else if (event.key === 'ArrowUp') move(event, -1);
    else if (event.key === 'Escape') {
      const original = priceToInput(saved);
      setLocal(original);
      onCellChange(row, product.id, original);
    }
  };

  const handleBlur = () => {
    // Al salir, deja el precio con 2 decimales (56 → 56.00)
    const parsed = parsePriceInput(local);
    if (local !== null && !parsed.error && !parsed.empty && local !== parsed.value.toFixed(2)) {
      onCellChange(row, product.id, parsed.value.toFixed(2));
    }
    setLocal(null);
  };

  const title = error
    || (stale ? `Este precio cambió a ${describeSaved(saved)} después de tu edición` : null)
    || (saved === null ? `Sin precio especial · usa el regular ${money(product.regular_price)}` : `Precio especial guardado: ${money(saved)}`);

  return (
    <div className="spm-cell">
      <label className={`spm-price ${dirty ? 'is-dirty' : ''} ${error ? 'is-invalid' : ''} ${saved === null && !dirty ? 'is-empty' : ''}`} title={title}>
        <span className="spm-price__prefix">S/</span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={shown}
          placeholder="—"
          data-cell={`${rowIndex}:${colIndex}`}
          aria-label={`Precio especial de ${product.name} para ${row.full_name}`}
          aria-invalid={error ? 'true' : undefined}
          onFocus={(event) => { setLocal(text); event.target.select(); }}
          onChange={(event) => { setLocal(event.target.value); onCellChange(row, product.id, event.target.value); }}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
        />
      </label>
      {stale && <small className="spm-cell__note spm-cell__note--warn">Ahora: {describeSaved(saved)}</small>}
      {!dirty && before !== undefined && (
        <small className="spm-cell__note">antes {before === null ? 'regular' : money(before)}</small>
      )}
    </div>
  );
};

const StatusCell = ({ row, dirty, saving, error }) => {
  let chip;
  if (saving) {
    chip = <span className="spm-status spm-status--saving"><span className="spm-spinner" aria-hidden="true" />Guardando…</span>;
  } else if (dirty) {
    chip = <span className="spm-status spm-status--dirty"><PencilIcon />Sin guardar</span>;
  } else if (row.status === 'ACTUALIZADO') {
    const who = [formatDateTime(row.updated_at), row.updated_by_name].filter(Boolean).join(' · ');
    chip = (
      <span className="spm-status spm-status--done" title={`Actualizado: ${who}`}>
        <CheckIcon />Actualizado
      </span>
    );
  } else {
    chip = <span className="spm-status spm-status--pending"><ClockIcon />Pendiente</span>;
  }
  return (
    <div className="spm-status-cell">
      {chip}
      {!saving && !dirty && row.status === 'ACTUALIZADO' && row.without_changes && (
        <small className="spm-status__note">sin cambios de precio</small>
      )}
      {error && <small className="spm-status__error" role="alert">{error}</small>}
    </div>
  );
};

const PriceRow = memo(({
  row, index, products, draft, error, saving, showGroup, onCellChange, onSaveRow, onRestoreRow
}) => {
  const dirty = Boolean(draft);
  const hasErrors = dirty && Object.entries(draft.values).some(([pid, text]) => cellError(text, draft.base[pid]) !== null);
  const pending = row.status === 'PENDIENTE';

  const canSave = !saving && (dirty ? !hasErrors : pending);
  const saveTitle = dirty
    ? (hasErrors ? 'Corrige los precios marcados en rojo' : 'Guardar los precios de este cliente')
    : (pending ? 'Marcar como actualizado sin cambiar sus precios' : 'Este cliente ya está actualizado');
  const canRestore = !saving && (dirty || row.status === 'ACTUALIZADO');
  const restoreTitle = dirty
    ? 'Descartar los cambios sin guardar'
    : (row.status === 'ACTUALIZADO' ? 'Deshacer: volver a los precios anteriores y dejarlo pendiente' : 'No hay cambios que restaurar');

  const typeLabel = CUSTOMER_TYPE_LABELS[row.customer_type] || 'Persona';
  const waUrl = row.phone ? buildWhatsAppUrl(row.phone) : null;

  return (
    <tr className={`spm-row ${dirty ? 'is-dirty' : ''} ${row.status === 'ACTUALIZADO' && !dirty ? 'is-done' : ''} ${error ? 'has-error' : ''}`}>
      <td className="spm-col-num">{row.row_number.toLocaleString('en-US')}</td>
      <td className="spm-col-customer">
        <div className="spm-customer">
          <CustomerAddress address={row.address} district={row.district} fallback="Sin dirección" size="sm" />
          <span className="spm-customer__name">{row.full_name}</span>
        </div>
      </td>
      {showGroup && <td className="spm-col-center"><span className="spm-group-pill">G{row.group_number}</span></td>}
      <td className="spm-col-center">
        <span className={`spm-type spm-type--${row.customer_type === 'NEGOCIO' ? 'business' : 'person'}`}>{typeLabel}</span>
      </td>
      <td className="spm-col-phone">
        {waUrl ? (
          <a className="spm-phone" href={waUrl} target="_blank" rel="noopener noreferrer" title="Escribir por WhatsApp">
            <WhatsAppLogo className="spm-phone__icon" />
            {formatPhoneDisplay(row.phone)}
          </a>
        ) : <span className="spm-muted">—</span>}
      </td>
      {products.map((product, colIndex) => {
        const pid = String(product.id);
        const cellDirty = dirty && pid in draft.values;
        const saved = row.prices?.[pid] ?? null;
        const original = row.originals && pid in row.originals ? row.originals[pid] : undefined;
        return (
          <td key={product.id} className="spm-col-price">
            <PriceCell
              row={row}
              product={product}
              text={cellDirty ? draft.values[pid] : priceToInput(saved)}
              dirty={cellDirty}
              error={cellDirty ? cellError(draft.values[pid], draft.base[pid]) : null}
              stale={cellDirty && !sameNumber(draft.base[pid], saved)}
              before={original !== undefined && !sameNumber(original, saved) ? original : undefined}
              rowIndex={index}
              colIndex={colIndex}
              onCellChange={onCellChange}
            />
          </td>
        );
      })}
      <td className="spm-col-status">
        <StatusCell row={row} dirty={dirty} saving={saving} error={error} />
      </td>
      <td className="spm-col-actions">
        <div className="spm-row-actions">
          <button type="button" className="spm-icon-btn spm-icon-btn--save" onClick={() => onSaveRow(row)} disabled={!canSave} title={saveTitle} aria-label={saveTitle}>
            <SaveIcon />
          </button>
          <button type="button" className="spm-icon-btn spm-icon-btn--restore" onClick={() => onRestoreRow(row)} disabled={!canRestore} title={restoreTitle} aria-label={restoreTitle}>
            <UndoIcon />
          </button>
        </div>
      </td>
    </tr>
  );
});
PriceRow.displayName = 'PriceRow';

/**
 * @param {Array}  rows       Clientes del proceso (ver listCustomers del backend)
 * @param {Array}  products   Productos visibles (columnas)
 * @param {object} drafts     API de useManualDrafts
 * @param {object} rowErrors  { [customerId]: mensaje }
 * @param {Set}    savingIds  Clientes guardándose
 */
export const ManualPriceTable = ({
  rows,
  products,
  drafts,
  rowErrors,
  savingIds,
  showGroup = false,
  loading = false,
  emptyText = 'No hay clientes con estos filtros.',
  onCellChange,
  onSaveRow,
  onRestoreRow
}) => {
  const columns = 6 + products.length + (showGroup ? 1 : 0);
  return (
    <div className={`spm-table-shell ${loading ? 'is-loading' : ''}`}>
      <TopScrollContainer className="spm-table-wrap" ariaLabel="Desplazamiento horizontal de los precios">
        <table className="spm-table spm-table--editable">
          <thead>
            <tr>
              <th rowSpan={2} className="spm-col-num">#</th>
              <th rowSpan={2} className="spm-col-customer">Cliente (Dirección y Nombre)</th>
              {showGroup && <th rowSpan={2} className="spm-col-center">Grupo</th>}
              <th rowSpan={2} className="spm-col-center">Tipo</th>
              <th rowSpan={2} className="spm-col-phone">Teléfono</th>
              {products.length > 0 && (
                <th colSpan={products.length} className="spm-th-products"><span className="spm-th-products__label">Precios Especiales por Producto</span></th>
              )}
              <th rowSpan={2} className="spm-col-status">Estado</th>
              <th rowSpan={2} className="spm-col-actions">Acciones</th>
            </tr>
            <tr>
              {products.map((product) => (
                <th key={product.id} className="spm-th-product" title={product.name}>
                  <span className="spm-th-product__name">{product.name}</span>
                  <span className="spm-th-product__regular">Regular {money(product.regular_price)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns} className="spm-empty">{loading ? 'Cargando clientes…' : emptyText}</td>
              </tr>
            ) : rows.map((row, index) => (
              <PriceRow
                key={row.customer_id}
                row={row}
                index={index}
                products={products}
                draft={drafts.drafts[String(row.customer_id)]}
                error={rowErrors[row.customer_id] || null}
                saving={savingIds.has(row.customer_id)}
                showGroup={showGroup}
                onCellChange={onCellChange}
                onSaveRow={onSaveRow}
                onRestoreRow={onRestoreRow}
              />
            ))}
          </tbody>
        </table>
      </TopScrollContainer>
    </div>
  );
};

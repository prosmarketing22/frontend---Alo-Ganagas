import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Paginación de tablas: "Mostrando X a Y de Z" + Anterior / Página n de m / Siguiente.
 * @param {{page:number, limit:number, total:number, totalPages:number}} pagination
 */
export const TablePagination = ({ pagination, onPageChange, itemLabel = 'registros', disabled = false }) => {
  if (!pagination || !pagination.total) return null;
  const { page, limit, total, totalPages } = pagination;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="ui-pagination">
      <span className="ui-pagination__info">
        Mostrando <strong>{from}</strong> a <strong>{to}</strong> de <strong>{total}</strong> {itemLabel}
      </span>
      {totalPages > 1 && (
        <div className="ui-pagination__controls">
          <button
            type="button"
            className="ui-pagination__btn"
            onClick={() => onPageChange(page - 1)}
            disabled={disabled || page <= 1}
          >
            <UiIcon name="chevronLeft" size={15} strokeWidth={2.4} />
            Anterior
          </button>
          <span className="ui-pagination__current">Página {page} de {totalPages}</span>
          <button
            type="button"
            className="ui-pagination__btn"
            onClick={() => onPageChange(page + 1)}
            disabled={disabled || page >= totalPages}
          >
            Siguiente
            <UiIcon name="chevronRight" size={15} strokeWidth={2.4} />
          </button>
        </div>
      )}
    </div>
  );
};

export default TablePagination;

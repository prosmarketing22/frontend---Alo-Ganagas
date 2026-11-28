/** Estados comunes de los reportes */

export const ReportLoading = () => (
  <div className="rp-state"><span className="cp-spinner" /> Generando reporte con los datos más recientes...</div>
);

export const ReportError = ({ message }) => (
  <div className="rp-state rp-state--error">⚠️ {message}</div>
);

export const ReportPager = ({ pagination, onPage, label = 'registros' }) => {
  if (!pagination || pagination.totalPages <= 1) return null;
  return (
    <div className="cd-pagination">
      <button type="button" className="customers-pagination-btn" disabled={pagination.page <= 1} onClick={() => onPage(pagination.page - 1)}>
        Anterior
      </button>
      <span>Página {pagination.page} de {pagination.totalPages} · {pagination.total} {label}</span>
      <button type="button" className="customers-pagination-btn" disabled={pagination.page >= pagination.totalPages} onClick={() => onPage(pagination.page + 1)}>
        Siguiente
      </button>
    </div>
  );
};

/**
 * Asigna a cada entidad un color fijo según su posición en un orden estable
 * (no según su ranking). Lo que no está en el orden va en gris ("Otros").
 */
export const colorFor = (key, order, palette) => {
  const index = order.indexOf(key);
  return index >= 0 && index < palette.length ? palette[index] : '#898781';
};

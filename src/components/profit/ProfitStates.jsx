import { UiIcon } from '../ui';

/** Mensaje de tabla vacía */
export const ProfitEmpty = ({ text = 'No hay datos para mostrar.', icon = 'barChart' }) => (
  <div className="profit-empty">
    <span className="profit-empty__icon"><UiIcon name={icon} size={26} /></span>
    <span>{text}</span>
  </div>
);

/** Filas de carga de una tabla */
export const SkeletonRows = ({ columns, rows = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, rowIndex) => (
      <tr key={rowIndex} className="profit-table__skeleton">
        {Array.from({ length: columns }).map((__, colIndex) => (
          <td key={colIndex}><span className="profit-skeleton" /></td>
        ))}
      </tr>
    ))}
  </>
);

/** Mensaje de error con reintento */
export const ProfitError = ({ message, onRetry }) => (
  <div className="profit-error" role="alert">
    <UiIcon name="alert" size={18} />
    <span>{message || 'No se pudo cargar esta sección del reporte.'}</span>
    {onRetry && (
      <button type="button" className="profit-error__retry" onClick={onRetry}>Reintentar</button>
    )}
  </div>
);

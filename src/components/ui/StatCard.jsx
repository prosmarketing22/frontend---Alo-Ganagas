import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Tarjeta KPI con fondo de color suave.
 * @param {'blue'|'green'|'sky'|'violet'|'purple'|'amber'|'red'|'gray'} tone
 * @param {string} icon       Nombre de ícono de <UiIcon />
 * @param {node}   label      Etiqueta principal
 * @param {node}   sublabel   Segunda línea de la etiqueta (p. ej. "(realizadas)" o el producto filtrado)
 * @param {node}   value      Valor destacado
 * @param {node}   valueAddon Elemento junto al valor (p. ej. ícono de verificación)
 * @param {node}   caption    Texto pequeño bajo el valor
 */
export const StatCard = ({
  tone = 'blue',
  icon,
  label,
  sublabel,
  value,
  valueAddon,
  caption,
  loading = false,
  title,
  className = ''
}) => (
  <article className={`ui-stat-card ui-stat-card--${tone} ${className}`} title={title}>
    <div className="ui-stat-card__head">
      {icon && (
        <span className="ui-stat-card__icon">
          <UiIcon name={icon} size={30} strokeWidth={1.8} />
        </span>
      )}
      <div className="ui-stat-card__label">
        <span>{label}</span>
        {sublabel && <span className="ui-stat-card__sublabel">{sublabel}</span>}
      </div>
    </div>
    <div className="ui-stat-card__body">
      {loading ? (
        <span className="ui-stat-card__skeleton" />
      ) : (
        <div className="ui-stat-card__value">
          <span>{value}</span>
          {valueAddon}
        </div>
      )}
      {caption && !loading && <div className="ui-stat-card__caption">{caption}</div>}
    </div>
  </article>
);

/** Grilla de tarjetas KPI (5 columnas en escritorio). */
export const StatGrid = ({ children, className = '' }) => (
  <div className={`ui-stat-grid ${className}`}>{children}</div>
);

export default StatCard;

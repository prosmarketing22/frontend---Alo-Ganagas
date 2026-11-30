import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

/**
 * Tarjeta KPI blanca con ícono en recuadro de color (estilo "Reportes de Utilidad").
 * @param {'blue'|'green'|'sky'|'violet'|'purple'|'amber'|'orange'|'red'|'pink'|'teal'|'gray'} tone  Color del ícono
 * @param {string|node} icon  Nombre de ícono de <UiIcon /> o un nodo React (ícono propio)
 * @param {node}   label       Etiqueta (se muestra en mayúsculas)
 * @param {node}   value       Valor destacado
 * @param {'navy'|'green'|'purple'|'blue'|'red'} valueTone  Color del valor
 * @param {node}   caption     Texto pequeño bajo el valor
 * @param {node}   hint        Elemento junto a la etiqueta (p. ej. un tooltip de ayuda)
 * @param {boolean} highlight  Fondo azul suave para el indicador principal
 */
export const KpiCard = ({
  tone = 'blue',
  icon,
  label,
  value,
  valueTone = 'navy',
  caption,
  hint,
  highlight = false,
  loading = false,
  title,
  className = ''
}) => (
  <article
    className={`ui-kpi ui-kpi--${tone} ${highlight ? 'ui-kpi--highlight' : ''} ${className}`}
    title={title}
  >
    {icon && (
      <span className="ui-kpi__icon" aria-hidden="true">
        {typeof icon === 'string' ? <UiIcon name={icon} size={24} strokeWidth={2} /> : icon}
      </span>
    )}
    <div className="ui-kpi__content">
      <div className="ui-kpi__label">
        <span>{label}</span>
        {hint}
      </div>
      {loading ? (
        <span className="ui-kpi__skeleton" />
      ) : (
        <div className={`ui-kpi__value ui-kpi__value--${valueTone}`}>{value}</div>
      )}
      {caption && <div className="ui-kpi__caption">{caption}</div>}
    </div>
  </article>
);

/** Grilla de tarjetas KPI (4 columnas en escritorio). */
export const KpiGrid = ({ children, className = '' }) => (
  <div className={`ui-kpi-grid ${className}`}>{children}</div>
);

export default KpiCard;

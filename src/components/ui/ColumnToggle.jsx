import { useEffect, useId, useRef, useState } from 'react';
import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

const PANEL_WIDTH = 270;
const VIEWPORT_MARGIN = 8;

/**
 * Botón "Columnas" con el panel "Mostrar / Ocultar columnas".
 * Usar junto con el hook useColumnVisibility (recuerda la elección en el navegador).
 *
 * @param {Array<{key: string, label: string}>} columns  Columnas que se pueden ocultar
 * @param {(key: string) => boolean} isVisible
 * @param {(key: string) => void} onToggle
 * @param {() => void} onShowAll
 */
export const ColumnToggle = ({
  columns,
  isVisible,
  onToggle,
  onShowAll,
  label = 'Columnas',
  title = 'Mostrar / Ocultar columnas'
}) => {
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();

  const visibleCount = columns.filter((column) => isVisible(column.key)).length;
  const allVisible = visibleCount === columns.length;

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  // Se abre alineado al borde derecho del botón; si no hay espacio a la izquierda, al izquierdo
  const handleToggleOpen = () => {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setAlignLeft(rect.right - PANEL_WIDTH < VIEWPORT_MARGIN);
    }
    setOpen((prev) => !prev);
  };

  return (
    <div className="ui-coltoggle" ref={wrapperRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`ui-coltoggle__btn ${open ? 'is-open' : ''}`}
        onClick={handleToggleOpen}
        aria-expanded={open}
        aria-controls={panelId}
        title={title}
      >
        <UiIcon name="eye" size={16} />
        {label}
        {!allVisible && <span className="ui-coltoggle__count">{visibleCount}/{columns.length}</span>}
      </button>

      {open && (
        <div
          id={panelId}
          className={`ui-coltoggle__panel ${alignLeft ? 'ui-coltoggle__panel--left' : ''}`}
          style={{ width: PANEL_WIDTH }}
          role="dialog"
          aria-label={title}
        >
          <div className="ui-coltoggle__head">
            <span className="ui-coltoggle__title">{title}</span>
            <button type="button" className="ui-coltoggle__close" onClick={() => setOpen(false)} aria-label="Cerrar">
              <UiIcon name="close" size={16} />
            </button>
          </div>

          <ul className="ui-coltoggle__list">
            {columns.map((column) => (
              <li key={column.key}>
                <label className="ui-coltoggle__option">
                  <input
                    type="checkbox"
                    checked={isVisible(column.key)}
                    onChange={() => onToggle(column.key)}
                  />
                  <span>{column.label}</span>
                </label>
              </li>
            ))}
          </ul>

          <div className="ui-coltoggle__foot">
            <span className="ui-coltoggle__summary">{visibleCount} de {columns.length} visibles</span>
            <button type="button" className="ui-coltoggle__all" onClick={onShowAll} disabled={allVisible}>
              Mostrar todas
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

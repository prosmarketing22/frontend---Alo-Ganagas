import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

// Pila de modales abiertos: Escape solo cierra el que está encima
const openModals = [];
let modalSeq = 0;

/**
 * Modal del UI kit: encabezado con ícono, cuerpo con scroll y pie fijo para las acciones.
 * Se cierra con Escape o el botón X (no al hacer clic fuera, para no perder formularios).
 * @param {'sm'|'md'|'lg'|'xl'} size
 * @param {boolean} busy  Bloquea el cierre mientras se guarda
 */
export const UiModal = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = 'md',
  children,
  footer,
  busy = false,
  className = ''
}) => {
  const panelRef = useRef(null);
  // Ref para no reenganchar el efecto cuando onClose cambia en cada render
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const idRef = useRef(null);
  if (idRef.current === null) idRef.current = ++modalSeq;

  useEffect(() => {
    if (!open) return undefined;
    const id = idRef.current;
    openModals.push(id);
    const onKey = (event) => {
      const isTop = openModals[openModals.length - 1] === id;
      if (event.key === 'Escape' && isTop && !busyRef.current) onCloseRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      const index = openModals.lastIndexOf(id);
      if (index >= 0) openModals.splice(index, 1);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="ui-modal-overlay">
      <div
        ref={panelRef}
        className={`ui-modal ui-modal--${size} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
      >
        <header className="ui-modal__head">
          {icon && (
            <span className="ui-modal__icon">
              {typeof icon === 'string' ? <UiIcon name={icon} size={20} /> : icon}
            </span>
          )}
          <div className="ui-modal__titles">
            <h2 className="ui-modal__title">{title}</h2>
            {subtitle && <p className="ui-modal__subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="ui-modal__close"
            onClick={() => onCloseRef.current?.()}
            disabled={busy}
            aria-label="Cerrar"
          >
            <UiIcon name="close" size={18} strokeWidth={2.4} />
          </button>
        </header>
        <div className="ui-modal__body">{children}</div>
        {footer && <footer className="ui-modal__foot">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
};

export default UiModal;

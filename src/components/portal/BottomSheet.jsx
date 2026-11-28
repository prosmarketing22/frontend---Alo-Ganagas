import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './BottomSheet.css';

/**
 * Hoja inferior (móvil) / modal centrado (escritorio) del portal cliente.
 * Se monta en <body> para no quedar atrapada en el scroll del layout.
 */
export const BottomSheet = ({ open, onClose, title, subtitle, children, footer, labelledBy = 'bottom-sheet-title' }) => {
  const panelRef = useRef(null);
  // onClose suele llegar como arrow inline (nuevo en cada render del padre).
  // Se guarda en un ref para que el efecto de apertura NO se re-ejecute al
  // escribir en un campo: si lo hiciera, volvería a enfocar el panel y el
  // input perdería el foco tras cada tecla.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Solo al abrir, y sin robar el foco si ya está dentro del panel
    if (!panelRef.current?.contains(document.activeElement)) {
      panelRef.current?.focus();
    }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="bottom-sheet" role="presentation">
      <div className="bottom-sheet__backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="bottom-sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        <div className="bottom-sheet__grabber" aria-hidden="true" />
        <header className="bottom-sheet__header">
          <div className="bottom-sheet__heading">
            <h2 id={labelledBy} className="bottom-sheet__title">{title}</h2>
            {subtitle && <p className="bottom-sheet__subtitle">{subtitle}</p>}
          </div>
          <button type="button" className="bottom-sheet__close" onClick={onClose} aria-label="Cerrar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <div className="bottom-sheet__body">{children}</div>
        {footer && <footer className="bottom-sheet__footer">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
};

export default BottomSheet;

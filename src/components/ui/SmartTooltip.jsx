import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../../styles/components/ui.css';

const VIEWPORT_MARGIN = 8;
const GAP = 8;
const HIDDEN_POSITION = { top: -9999, left: -9999, side: 'bottom', arrowLeft: 16, ready: false };

/**
 * Nube flotante (tooltip) que se abre al pasar el mouse o enfocar el disparador.
 *
 * Detecta los bordes de la pantalla: si no cabe hacia la derecha se abre hacia la
 * izquierda, si no cabe abajo se abre arriba y, en último caso, se ajusta dentro de
 * la ventana para que siempre se vea completa sin necesidad de hacer scroll.
 * Se renderiza en un portal, así que no la recortan tablas con overflow.
 *
 * @param {node}   content    Contenido de la nube
 * @param {'bottom'|'top'} placement  Lado preferido
 * @param {number} maxWidth   Ancho máximo en px
 * @param {string} as         Etiqueta del disparador (span por defecto)
 */
export const SmartTooltip = ({
  content,
  children,
  placement = 'bottom',
  maxWidth = 440,
  openDelay = 90,
  closeDelay = 140,
  as: Tag = 'span',
  className = '',
  tooltipClassName = '',
  ariaLabel
}) => {
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);
  const openTimer = useRef(null);
  const closeTimer = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(HIDDEN_POSITION);

  const clearTimers = () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  };

  const show = () => {
    clearTimers();
    openTimer.current = setTimeout(() => setOpen(true), openDelay);
  };

  const hide = () => {
    clearTimers();
    closeTimer.current = setTimeout(() => {
      setOpen(false);
      setPosition(HIDDEN_POSITION);
    }, closeDelay);
  };

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const tooltip = tooltipRef.current;
    if (!trigger || !tooltip) return;

    const rect = trigger.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;

    // Vertical: lado preferido; si no cabe y el opuesto tiene más espacio, se invierte
    const spaceBelow = viewportHeight - rect.bottom - GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - GAP - VIEWPORT_MARGIN;
    let side = placement;
    if (side === 'bottom' && height > spaceBelow && spaceAbove > spaceBelow) side = 'top';
    if (side === 'top' && height > spaceAbove && spaceBelow > spaceAbove) side = 'bottom';

    let top = side === 'bottom' ? rect.bottom + GAP : rect.top - GAP - height;
    top = Math.max(VIEWPORT_MARGIN, Math.min(top, viewportHeight - height - VIEWPORT_MARGIN));

    // Horizontal: se abre hacia la derecha; si se sale, hacia la izquierda; si aún no cabe, se ajusta
    let left = rect.left;
    if (left + width > viewportWidth - VIEWPORT_MARGIN) left = rect.right - width;
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, viewportWidth - width - VIEWPORT_MARGIN));

    const arrowLeft = Math.max(14, Math.min(rect.left + rect.width / 2 - left, width - 14));
    setPosition({ top, left, side, arrowLeft, ready: true });
  }, [placement]);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, content, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handle = () => updatePosition();
    window.addEventListener('scroll', handle, true);
    window.addEventListener('resize', handle);
    return () => {
      window.removeEventListener('scroll', handle, true);
      window.removeEventListener('resize', handle);
    };
  }, [open, updatePosition]);

  useEffect(() => () => clearTimers(), []);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      clearTimers();
      setOpen(false);
      setPosition(HIDDEN_POSITION);
    }
  };

  return (
    <>
      <Tag
        ref={triggerRef}
        className={`ui-tooltip-trigger ${className}`}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        aria-label={ariaLabel}
      >
        {children}
      </Tag>
      {open && createPortal(
        <div
          ref={tooltipRef}
          role="tooltip"
          className={`ui-tooltip ui-tooltip--${position.side} ${tooltipClassName}`}
          style={{
            top: position.top,
            left: position.left,
            maxWidth: `min(${maxWidth}px, calc(100vw - ${VIEWPORT_MARGIN * 2}px))`,
            visibility: position.ready ? 'visible' : 'hidden'
          }}
          onMouseEnter={show}
          onMouseLeave={hide}
        >
          <span className="ui-tooltip__arrow" style={{ left: position.arrowLeft }} />
          <div className="ui-tooltip__content">{content}</div>
        </div>,
        document.body
      )}
    </>
  );
};

export default SmartTooltip;

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { UiIcon } from './UiIcon';
import '../../styles/components/ui.css';

const MIN_THUMB = 48;
const KEY_STEP = 80;

/**
 * Contenedor con scroll horizontal y una barra de desplazamiento ENCIMA del contenido
 * (sobre los encabezados de la tabla), sincronizada con el scroll nativo de abajo.
 *
 * - Flechas ‹ › para moverse a izquierda/derecha.
 * - La barra se arrastra con mouse o dedo, o se hace clic en el riel para saltar.
 * - Se oculta sola cuando todas las columnas caben en pantalla.
 *
 * @param {string} className  Clases del contenedor con scroll (p. ej. customers-table-container)
 */
export const TopScrollContainer = ({
  children,
  className = '',
  ariaLabel = 'Desplazamiento horizontal de la tabla'
}) => {
  const bodyId = useId();
  const bodyRef = useRef(null);
  const trackRef = useRef(null);
  const thumbRef = useRef(null);
  const metrics = useRef({ max: 0, thumbW: 0, trackW: 0 });
  const drag = useRef(null);
  const [state, setState] = useState({ overflow: false, atStart: true, atEnd: false });

  // Posición de la barra: se pinta directo en el DOM para no re-renderizar la tabla al desplazar
  const paint = useCallback(() => {
    const body = bodyRef.current;
    if (!body) return;
    const max = Math.max(0, body.scrollWidth - body.clientWidth);
    const left = Math.min(body.scrollLeft, max);
    const track = trackRef.current;
    const thumb = thumbRef.current;

    if (track && thumb && body.scrollWidth > 0) {
      const trackW = track.clientWidth;
      const thumbW = Math.min(trackW, Math.max(MIN_THUMB, Math.round((trackW * body.clientWidth) / body.scrollWidth)));
      const x = max > 0 ? (trackW - thumbW) * (left / max) : 0;
      thumb.style.width = `${thumbW}px`;
      thumb.style.transform = `translateX(${x}px)`;
      track.setAttribute('aria-valuenow', String(max > 0 ? Math.round((left / max) * 100) : 0));
      metrics.current = { max, thumbW, trackW };
    }

    const next = { overflow: max > 1, atStart: left <= 1, atEnd: left >= max - 1 };
    setState((prev) => (
      prev.overflow === next.overflow && prev.atStart === next.atStart && prev.atEnd === next.atEnd ? prev : next
    ));
  }, []);

  // Recalcula al cambiar el ancho de la pantalla, de la tabla o las columnas visibles
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return undefined;
    paint();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', paint);
      return () => window.removeEventListener('resize', paint);
    }
    const observer = new ResizeObserver(paint);
    observer.observe(body);
    Array.from(body.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [paint, children]);

  // Al aparecer la barra hay que medir el riel recién montado
  useLayoutEffect(() => {
    if (state.overflow) paint();
  }, [state.overflow, paint]);

  const scrollTo = (left, smooth = true) => {
    const body = bodyRef.current;
    if (!body) return;
    if (smooth && typeof body.scrollTo === 'function') body.scrollTo({ left, behavior: 'smooth' });
    else body.scrollLeft = left;
  };

  const scrollByStep = (direction) => {
    const body = bodyRef.current;
    if (!body) return;
    scrollTo(body.scrollLeft + direction * Math.max(160, body.clientWidth * 0.5));
  };

  // ---------- Arrastre de la barra ----------
  const handleThumbPointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, left: bodyRef.current?.scrollLeft || 0 };
    trackRef.current?.classList.add('is-dragging');
  };

  const handleThumbPointerMove = (e) => {
    if (!drag.current || !bodyRef.current) return;
    const { max, thumbW, trackW } = metrics.current;
    const room = trackW - thumbW;
    if (room <= 0) return;
    bodyRef.current.scrollLeft = drag.current.left + (e.clientX - drag.current.x) * (max / room);
  };

  const handleThumbPointerUp = (e) => {
    if (!drag.current) return;
    drag.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    trackRef.current?.classList.remove('is-dragging');
  };

  // Clic en el riel: centra la barra donde se hizo clic
  const handleTrackPointerDown = (e) => {
    if (e.target === thumbRef.current || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const { max, thumbW, trackW } = metrics.current;
    const room = trackW - thumbW;
    if (room <= 0) return;
    const x = Math.min(Math.max(e.clientX - rect.left - thumbW / 2, 0), room);
    scrollTo((x / room) * max);
  };

  const handleTrackKeyDown = (e) => {
    const body = bodyRef.current;
    if (!body) return;
    const page = body.clientWidth * 0.8;
    const moves = {
      ArrowLeft: body.scrollLeft - KEY_STEP,
      ArrowRight: body.scrollLeft + KEY_STEP,
      PageUp: body.scrollLeft - page,
      PageDown: body.scrollLeft + page,
      Home: 0,
      End: metrics.current.max
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    scrollTo(moves[e.key], false);
  };

  return (
    <div className="ui-hscroll">
      {state.overflow && (
        <div className="ui-hscroll__bar">
          <button
            type="button"
            className="ui-hscroll__arrow"
            onClick={() => scrollByStep(-1)}
            disabled={state.atStart}
            aria-label="Desplazar a la izquierda"
            title="Ver columnas de la izquierda"
          >
            <UiIcon name="chevronLeft" size={16} strokeWidth={2.5} />
          </button>
          <div
            ref={trackRef}
            className="ui-hscroll__track"
            role="scrollbar"
            tabIndex={0}
            aria-controls={bodyId}
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={0}
            aria-label={ariaLabel}
            onPointerDown={handleTrackPointerDown}
            onKeyDown={handleTrackKeyDown}
          >
            <div
              ref={thumbRef}
              className="ui-hscroll__thumb"
              onPointerDown={handleThumbPointerDown}
              onPointerMove={handleThumbPointerMove}
              onPointerUp={handleThumbPointerUp}
              onPointerCancel={handleThumbPointerUp}
            />
          </div>
          <button
            type="button"
            className="ui-hscroll__arrow"
            onClick={() => scrollByStep(1)}
            disabled={state.atEnd}
            aria-label="Desplazar a la derecha"
            title="Ver columnas de la derecha"
          >
            <UiIcon name="chevronRight" size={16} strokeWidth={2.5} />
          </button>
        </div>
      )}
      <div id={bodyId} ref={bodyRef} className={className} onScroll={paint}>
        {children}
      </div>
    </div>
  );
};

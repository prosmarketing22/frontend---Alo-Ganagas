import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MtIcon } from './MtIcon';

/**
 * Firma digital del cliente: lienzo grande a pantalla completa (firmar en un recuadro
 * pequeño desde el celular es incómodo). Devuelve un PNG (Blob) con fondo transparente.
 */
export const SignaturePadModal = ({ open, onClose, onSave, signerName }) => {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const lastPoint = useRef(null);
  const bounds = useRef(null);
  const [hasInk, setHasInk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0b2a66';
    ctx.lineWidth = 2.6;
    bounds.current = null;
    setHasInk(false);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Esperar al layout para medir el lienzo
    const raf = requestAnimationFrame(setupCanvas);
    const onResize = () => setupCanvas();
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, setupCanvas]);

  const pointFrom = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const p = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    // Área firmada, para recortar el PNG y que la firma se vea grande en el recuadro
    const b = bounds.current;
    bounds.current = b
      ? { minX: Math.min(b.minX, p.x), minY: Math.min(b.minY, p.y), maxX: Math.max(b.maxX, p.x), maxY: Math.max(b.maxY, p.y) }
      : { minX: p.x, minY: p.y, maxX: p.x, maxY: p.y };
    return p;
  };

  const handleDown = (event) => {
    event.preventDefault();
    canvasRef.current.setPointerCapture?.(event.pointerId);
    drawing.current = true;
    const p = pointFrom(event);
    lastPoint.current = p;
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#0b2a66';
    ctx.fill();
    setHasInk(true);
  };

  const handleMove = (event) => {
    if (!drawing.current) return;
    event.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    const p = pointFrom(event);
    const last = lastPoint.current;
    // Curva suave entre puntos intermedios
    const mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
    ctx.beginPath();
    ctx.moveTo(last.midX ?? last.x, last.midY ?? last.y);
    ctx.quadraticCurveTo(last.x, last.y, mid.x, mid.y);
    ctx.stroke();
    lastPoint.current = { ...p, midX: mid.x, midY: mid.y };
  };

  const handleUp = () => {
    drawing.current = false;
    lastPoint.current = null;
  };

  const handleSave = async () => {
    if (!hasInk || saving) return;
    setSaving(true);
    setError(null);
    try {
      const source = canvasRef.current;
      const ratio = source.width / source.getBoundingClientRect().width || 1;
      let canvas = source;
      const b = bounds.current;
      if (b) {
        const pad = 14;
        const sx = Math.max(0, Math.floor((b.minX - pad) * ratio));
        const sy = Math.max(0, Math.floor((b.minY - pad) * ratio));
        const sw = Math.min(source.width - sx, Math.ceil((b.maxX - b.minX + pad * 2) * ratio));
        const sh = Math.min(source.height - sy, Math.ceil((b.maxY - b.minY + pad * 2) * ratio));
        if (sw > 0 && sh > 0) {
          canvas = document.createElement('canvas');
          canvas.width = sw;
          canvas.height = sh;
          canvas.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
        }
      }
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const dataUrl = canvas.toDataURL('image/png');
      await onSave({ blob, dataUrl });
    } catch (err) {
      setError(err.message || 'No se pudo guardar la firma. Revisa tu conexión e inténtalo otra vez.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return createPortal(
    <div className="mt-sign-overlay" role="dialog" aria-modal="true" aria-label="Firma del cliente">
      <div className="mt-sign">
        <header className="mt-sign__header">
          <div>
            <h2 className="mt-sign__title">Firma del cliente</h2>
            <p className="mt-sign__subtitle">{signerName ? `Firma de ${signerName}` : 'Pide al cliente que firme dentro del recuadro'}</p>
          </div>
          <button type="button" className="mt-sign__close" onClick={onClose} aria-label="Cerrar" disabled={saving}>
            <MtIcon name="close" size={20} />
          </button>
        </header>

        <div className="mt-sign__pad">
          <canvas
            ref={canvasRef}
            className="mt-sign__canvas"
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleUp}
            onPointerLeave={handleUp}
          />
          <div className="mt-sign__baseline" aria-hidden="true" />
          {!hasInk && <span className="mt-sign__placeholder">Firme aquí</span>}
        </div>

        {error && <p className="mt-sign__error" role="alert">{error}</p>}

        <footer className="mt-sign__actions">
          <button type="button" className="mt-sign__btn mt-sign__btn--ghost" onClick={setupCanvas} disabled={!hasInk || saving}>
            <MtIcon name="refresh" size={16} /> Limpiar
          </button>
          <button type="button" className="mt-sign__btn mt-sign__btn--primary" onClick={handleSave} disabled={!hasInk || saving}>
            <MtIcon name="check" size={18} /> {saving ? 'Guardando…' : 'Guardar firma'}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
};

export default SignaturePadModal;

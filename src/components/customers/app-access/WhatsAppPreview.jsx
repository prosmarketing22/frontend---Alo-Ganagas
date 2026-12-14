import { Fragment } from 'react';
import { WhatsAppLogo } from '../../portal/WhatsAppLogo';
import '../../../styles/components/appAccess.css';

// Formato básico de WhatsApp: *negrita*, _cursiva_, ~tachado~ y enlaces resaltados.
const TOKEN_REGEX = /(https?:\/\/[^\s]+)|\*([^*\n]+)\*|_([^_\n]+)_|~([^~\n]+)~/g;

const formatLine = (line, lineIndex) => {
  const parts = [];
  let last = 0;
  let match;
  TOKEN_REGEX.lastIndex = 0;
  while ((match = TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > last) parts.push(line.slice(last, match.index));
    const key = `${lineIndex}-${match.index}`;
    if (match[1]) parts.push(<span key={key} className="aa-wa__link">{match[1]}</span>);
    else if (match[2]) parts.push(<strong key={key}>{match[2]}</strong>);
    else if (match[3]) parts.push(<em key={key}>{match[3]}</em>);
    else if (match[4]) parts.push(<s key={key}>{match[4]}</s>);
    last = match.index + match[0].length;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
};

/**
 * Vista previa del mensaje como se verá en WhatsApp (burbuja verde).
 * @param {string} message  texto final
 * @param {string} contact  nombre en la cabecera del chat
 * @param {string} phone    número mostrado bajo el nombre
 * @param {node}   note     aviso bajo la burbuja
 */
export const WhatsAppPreview = ({ message, contact, phone, note, className = '' }) => {
  const lines = String(message || '').split('\n');
  return (
    <div className={`aa-wa ${className}`}>
      <div className="aa-wa__head">
        <span className="aa-wa__avatar" aria-hidden="true">{String(contact || '?').trim().charAt(0).toUpperCase()}</span>
        <div className="aa-wa__who">
          <strong>{contact || 'Cliente'}</strong>
          {phone && <span>{phone}</span>}
        </div>
        <WhatsAppLogo className="aa-wa__logo" />
      </div>
      <div className="aa-wa__chat">
        <div className="aa-wa__bubble">
          {message ? lines.map((line, index) => (
            <Fragment key={index}>
              {formatLine(line, index)}
              {index < lines.length - 1 && <br />}
            </Fragment>
          )) : <span className="aa-wa__empty">El mensaje aparecerá aquí.</span>}
        </div>
      </div>
      {note && <div className="aa-wa__note">{note}</div>}
    </div>
  );
};

export default WhatsAppPreview;

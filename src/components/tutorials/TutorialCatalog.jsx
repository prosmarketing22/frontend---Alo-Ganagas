import { UiIcon } from '../ui/UiIcon';
import { TutorialCard } from './TutorialCard';
import { SECTION_PREVIEW_LIMIT } from '../../utils/tutorialMedia';
import '../../styles/components/tutorials.css';

/**
 * Secciones con sus primeros tutoriales (carrusel en el celular, cuadrícula en
 * pantallas grandes) y "Ver todos" cuando la sección tiene más contenido.
 * La usan la App del cliente y la vista previa de Gerencia.
 */
export const TutorialCatalog = ({ sections, onOpen, onLinkOpen, onSeeAll }) => (
  <div className="tuto-catalog">
    {sections.map((section) => {
      const hasMore = section.items.length > SECTION_PREVIEW_LIMIT;
      return (
        <section key={section.id} className="tuto-section" aria-labelledby={`tuto-section-${section.id}`}>
          <header className="tuto-section__head">
            <div className="tuto-section__titles">
              <h2 id={`tuto-section-${section.id}`} className="tuto-section__name">{section.name}</h2>
              {section.description && <p className="tuto-section__desc">{section.description}</p>}
            </div>
            {hasMore && (
              <button type="button" className="tuto-section__all" onClick={() => onSeeAll?.(section)}>
                Ver todos ({section.items.length})
                <UiIcon name="chevronRight" size={14} strokeWidth={2.6} />
              </button>
            )}
          </header>

          <div className="tuto-rail" role="list">
            {section.items.slice(0, SECTION_PREVIEW_LIMIT).map((item) => (
              <div key={item.id} role="listitem" className="tuto-rail__item">
                <TutorialCard item={item} onOpen={onOpen} onLinkOpen={onLinkOpen} />
              </div>
            ))}
            {hasMore && (
              <div role="listitem" className="tuto-rail__item tuto-rail__item--more">
                <button type="button" className="tuto-more" onClick={() => onSeeAll?.(section)}>
                  <span className="tuto-more__icon"><UiIcon name="layers" size={24} /></span>
                  <strong>Ver todos</strong>
                  <span>{section.items.length} contenidos</span>
                </button>
              </div>
            )}
          </div>
        </section>
      );
    })}
  </div>
);

export default TutorialCatalog;

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { tutorialService } from '../../services/tutorialService';
import { OrderTopBar } from '../../components/portal/order/OrderChrome';
import { UiIcon } from '../../components/ui/UiIcon';
import { TutorialCard } from '../../components/tutorials/TutorialCard';
import { TutorialCatalog } from '../../components/tutorials/TutorialCatalog';
import { TutorialViewer } from '../../components/tutorials/TutorialViewer';
import { matchesSearch } from '../../utils/textSearch';
import './CreateOrderPage.css';
import './TutorialsPage.css';

/**
 * VIDEOTUTORIALES Y BENEFICIOS (App del cliente)
 * - /portal/tutorials             todas las secciones (con "Ver todos" si crecen) y búsqueda
 * - /portal/tutorials/:sectionId  todos los contenidos de una sección
 * El tutorial abierto va en la URL (?ver=ID): el botón Atrás del celular lo cierra.
 */
export const TutorialsPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { sectionId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sections, setSections] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await tutorialService.getCatalog();
      setSections(response.data?.sections || []);
    } catch (err) {
      setLoadError(err.message || 'No se pudieron cargar los tutoriales');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const items = useMemo(
    () => (sections || []).flatMap((s) => s.items.map((item) => ({ ...item, section_name: s.name }))),
    [sections]
  );

  const currentSection = sectionId ? (sections || []).find((s) => String(s.id) === String(sectionId)) : null;
  const openId = Number(searchParams.get('ver'));
  const openItem = openId ? items.find((i) => i.id === openId) : null;

  const registerView = (item) => {
    tutorialService.registerView(item.id).catch(() => {});
  };

  const openTutorial = (item) => {
    registerView(item);
    const params = new URLSearchParams(searchParams);
    params.set('ver', String(item.id));
    navigate({ search: `?${params.toString()}` }, { state: { tutorialOpened: true } });
  };

  const closeTutorial = () => {
    if (location.state?.tutorialOpened) {
      navigate(-1);
      return;
    }
    const params = new URLSearchParams(searchParams);
    params.delete('ver');
    setSearchParams(params, { replace: true });
  };

  const goBack = () => navigate(sectionId ? '/portal/tutorials' : '/portal');

  const results = useMemo(() => {
    if (!search.trim()) return null;
    return items.filter((item) => matchesSearch(search, [item.title, item.description, item.section_name]));
  }, [items, search]);

  let content;
  if (loadError) {
    content = (
      <div className="tuto-page__state">
        <UiIcon name="alert" size={40} strokeWidth={1.8} />
        <p>{loadError}</p>
        <button type="button" className="of-btn of-btn--grad" onClick={load}>Reintentar</button>
      </div>
    );
  } else if (!sections) {
    content = (
      <div className="tuto-page__skeleton" aria-busy="true" aria-label="Cargando tutoriales">
        {[0, 1].map((n) => (
          <div key={n} className="tuto-page__skeleton-section">
            <span className="tuto-page__skeleton-line" />
            <div className="tuto-page__skeleton-row">
              <span className="tuto-page__skeleton-card" />
              <span className="tuto-page__skeleton-card" />
            </div>
          </div>
        ))}
      </div>
    );
  } else if (sectionId) {
    content = currentSection ? (
      <>
        {currentSection.description && <p className="tuto-page__lead">{currentSection.description}</p>}
        <p className="tuto-page__count">{currentSection.items.length} contenido{currentSection.items.length === 1 ? '' : 's'}</p>
        <div className="tuto-grid">
          {currentSection.items.map((item) => (
            <TutorialCard key={item.id} item={item} onOpen={openTutorial} onLinkOpen={registerView} showDescription />
          ))}
        </div>
      </>
    ) : (
      <div className="tuto-page__state">
        <UiIcon name="info" size={40} />
        <p>Esta sección ya no está disponible.</p>
        <button type="button" className="of-btn of-btn--grad" onClick={() => navigate('/portal/tutorials', { replace: true })}>
          Ver todos los tutoriales
        </button>
      </div>
    );
  } else if (items.length === 0) {
    content = (
      <div className="tuto-page__state">
        <span className="tuto-page__state-icon"><UiIcon name="video" size={34} strokeWidth={1.8} /></span>
        <p><strong>Muy pronto</strong> encontrarás aquí videos y guías para aprovechar tu App y los beneficios de Aló Ganagas.</p>
        <button type="button" className="of-btn of-btn--grad" onClick={() => navigate('/portal')}>Volver al inicio</button>
      </div>
    );
  } else {
    content = (
      <>
        <section className="tuto-page__hero">
          <span className="tuto-page__hero-icon" aria-hidden="true"><UiIcon name="play" size={22} /></span>
          <div>
            <strong>Aprende a usar tu App</strong>
            <p>Mira los tutoriales y descubre cómo aprovechar todos tus beneficios. Toca uno para verlo aquí mismo.</p>
          </div>
        </section>

        {items.length > 3 && (
          <label className="tuto-page__search">
            <UiIcon name="search" size={18} strokeWidth={2.4} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar tutorial…"
              aria-label="Buscar tutorial"
              enterKeyHint="search"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Borrar búsqueda">
                <UiIcon name="close" size={16} strokeWidth={2.6} />
              </button>
            )}
          </label>
        )}

        {results ? (
          results.length > 0 ? (
            <div className="tuto-grid">
              {results.map((item) => (
                <TutorialCard
                  key={item.id}
                  item={item}
                  onOpen={openTutorial}
                  onLinkOpen={registerView}
                  sectionName={item.section_name}
                  showDescription
                />
              ))}
            </div>
          ) : (
            <div className="tuto-page__state tuto-page__state--compact">
              <UiIcon name="search" size={30} />
              <p>No encontramos tutoriales con “{search.trim()}”.</p>
            </div>
          )
        ) : (
          <TutorialCatalog
            sections={sections}
            onOpen={openTutorial}
            onLinkOpen={registerView}
            onSeeAll={(section) => navigate(`/portal/tutorials/${section.id}`)}
          />
        )}
      </>
    );
  }

  return (
    <div className="of-page tuto-page">
      <OrderTopBar title={currentSection?.name || 'Videotutoriales y Beneficios'} onBack={goBack} />
      <main className="of-main tuto-page__main">{content}</main>

      {openItem && (
        <TutorialViewer item={openItem} sectionName={openItem.section_name} onClose={closeTutorial} />
      )}
    </div>
  );
};

export default TutorialsPage;

// ============================================================
// VIDEOTUTORIALES Y BENEFICIOS — administración (solo GERENTE)
// - Secciones con nombre y descripción (ordenar, activar, editar, eliminar)
// - Tutoriales: video subido o enlazado (YouTube/Vimeo/Drive), PDF o enlace,
//   con portada, orden y activo/inactivo
// - Vista previa con las mismas piezas que ve el cliente en su App
// Todo se publica al instante: no hace falta actualizar el APK.
// ============================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PageHeader, LineTabs, UiButton, UiIcon, UiSwitch, StatusBadge, KpiCard, KpiGrid
} from '../../components/ui';
import { ModalConfirmacion } from '../../components/common/ModalConfirmacion';
import { TutorialCover } from '../../components/tutorials/TutorialCard';
import { TutorialCatalog } from '../../components/tutorials/TutorialCatalog';
import { TutorialViewer } from '../../components/tutorials/TutorialViewer';
import { SectionFormModal } from '../../components/tutorials/admin/SectionFormModal';
import { TutorialFormModal } from '../../components/tutorials/admin/TutorialFormModal';
import { tutorialService } from '../../services/tutorialService';
import {
  CONTENT_TYPES, VIDEO_PROVIDER_LABELS, parseVideoUrl, formatFileSize, formatDuration
} from '../../utils/tutorialMedia';
import { formatDate } from '../../utils/formatters';
import '../../styles/components/tutorialsAdmin.css';

const moveInList = (list, index, delta) => {
  const target = index + delta;
  if (target < 0 || target >= list.length) return null;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

const describeSource = (item) => {
  if (item.content_type === 'VIDEO') {
    if (item.file_path) {
      return ['Video subido', formatFileSize(item.file_size), formatDuration(item.duration_seconds)].filter(Boolean).join(' · ');
    }
    const parsed = parseVideoUrl(item.external_url);
    return parsed ? `Video de ${VIDEO_PROVIDER_LABELS[parsed.provider]}` : 'Enlace de video';
  }
  if (item.content_type === 'PDF') return ['PDF', formatFileSize(item.file_size)].filter(Boolean).join(' · ');
  try {
    return `Enlace · ${new URL(item.external_url).hostname.replace(/^www\./, '')}`;
  } catch {
    return 'Enlace';
  }
};

export const TutorialsSettingsPage = () => {
  const [tab, setTab] = useState('manage');
  const [sections, setSections] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [message, setMessage] = useState(null);
  const [sectionModal, setSectionModal] = useState({ open: false, section: null });
  const [itemModal, setItemModal] = useState({ open: false, item: null, sectionId: null });
  const [confirm, setConfirm] = useState(null); // { kind: 'section'|'item', target }
  const [deleting, setDeleting] = useState(false);
  const [busyKey, setBusyKey] = useState(null);
  const [preview, setPreview] = useState(null); // { item, sectionName }

  const load = useCallback(async () => {
    try {
      const response = await tutorialService.getAdminCatalog();
      setSections(response.data?.sections || []);
      setLoadError(null);
    } catch (err) {
      setLoadError(err.message || 'No se pudo cargar el contenido');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const notify = (type, text) => setMessage({ type, text });

  const stats = useMemo(() => {
    const list = sections || [];
    const items = list.flatMap((s) => s.items.map((i) => ({ ...i, sectionActive: s.is_active })));
    return {
      sections: list.length,
      activeSections: list.filter((s) => s.is_active).length,
      items: items.length,
      published: items.filter((i) => i.is_active && i.sectionActive).length,
      videos: items.filter((i) => i.content_type === 'VIDEO').length,
      pdfs: items.filter((i) => i.content_type === 'PDF').length,
      links: items.filter((i) => i.content_type === 'LINK').length,
      views: items.reduce((sum, i) => sum + Number(i.view_count || 0), 0)
    };
  }, [sections]);

  // Lo que ve el cliente: secciones activas con contenidos activos
  const clientSections = useMemo(
    () => (sections || [])
      .filter((s) => s.is_active)
      .map((s) => ({ ...s, items: s.items.filter((i) => i.is_active) }))
      .filter((s) => s.items.length > 0),
    [sections]
  );

  const run = async (key, action, successText) => {
    setBusyKey(key);
    try {
      await action();
      await load();
      if (successText) notify('success', successText);
    } catch (err) {
      notify('error', err.message || 'No se pudo completar la acción');
      await load();
    } finally {
      setBusyKey(null);
    }
  };

  const moveSection = (index, delta) => {
    const next = moveInList(sections, index, delta);
    if (!next) return;
    setSections(next);
    run(`order-sections`, () => tutorialService.reorderSections(next.map((s) => s.id)));
  };

  const moveItem = (section, index, delta) => {
    const nextItems = moveInList(section.items, index, delta);
    if (!nextItems) return;
    setSections((prev) => prev.map((s) => (s.id === section.id ? { ...s, items: nextItems } : s)));
    run(`order-${section.id}`, () => tutorialService.reorderItems(section.id, nextItems.map((i) => i.id)));
  };

  const toggleSection = (section, value) => run(
    `section-${section.id}`,
    () => tutorialService.setSectionActive(section.id, value),
    value ? `"${section.name}" ya se muestra en la App.` : `"${section.name}" quedó oculta para los clientes.`
  );

  const toggleItem = (item, value) => run(
    `item-${item.id}`,
    () => tutorialService.setItemActive(item.id, value),
    value ? `"${item.title}" publicado.` : `"${item.title}" quedó oculto para los clientes.`
  );

  const confirmDelete = async () => {
    if (!confirm) return;
    setDeleting(true);
    try {
      if (confirm.kind === 'section') {
        await tutorialService.deleteSection(confirm.target.id);
        notify('success', `Sección "${confirm.target.name}" eliminada.`);
      } else {
        await tutorialService.deleteItem(confirm.target.id);
        notify('success', `Tutorial "${confirm.target.title}" eliminado.`);
      }
      setConfirm(null);
      await load();
    } catch (err) {
      notify('error', err.message || 'No se pudo eliminar');
    } finally {
      setDeleting(false);
    }
  };

  const openPreview = (item, sectionName) => {
    if (item.content_type === 'LINK') {
      window.open(item.external_url, '_blank', 'noopener,noreferrer');
      return;
    }
    setPreview({ item, sectionName });
  };

  const sectionNameOf = (item) => sections?.find((s) => s.id === item.section_id)?.name;

  const headerActions = (
    <>
      <UiButton variant="outline" icon="layers" onClick={() => setSectionModal({ open: true, section: null })}>
        Nueva sección
      </UiButton>
      <UiButton
        icon="plus"
        onClick={() => setItemModal({ open: true, item: null, sectionId: sections?.[0]?.id || null })}
        disabled={!sections?.length}
        title={sections?.length ? undefined : 'Primero crea una sección'}
      >
        Nuevo tutorial
      </UiButton>
    </>
  );

  if (!sections) {
    return (
      <div className="tut-adm-page">
        <PageHeader icon="video" title="Videotutoriales y Beneficios" />
        <div className="tut-adm-state">
          {loadError ? (
            <>
              <p>{loadError}</p>
              <UiButton icon="refresh" onClick={load}>Reintentar</UiButton>
            </>
          ) : <p>Cargando contenido…</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="tut-adm-page">
      <PageHeader
        icon="video"
        title="Videotutoriales y Beneficios"
        subtitle="Publica videos, PDF y enlaces que los clientes ven en su App. Los cambios se ven al instante, sin actualizar el APK."
        actions={headerActions}
      />

      <KpiGrid className="tut-adm-kpis">
        <KpiCard tone="blue" icon="layers" label="Secciones visibles" value={`${stats.activeSections} de ${stats.sections}`} />
        <KpiCard
          tone="green"
          icon="checkCircle"
          label="Tutoriales publicados"
          value={stats.published}
          caption={`${stats.videos} video${stats.videos === 1 ? '' : 's'} · ${stats.pdfs} PDF · ${stats.links} enlace${stats.links === 1 ? '' : 's'}`}
        />
        <KpiCard tone="violet" icon="eye" label="Veces abiertos por clientes" value={stats.views.toLocaleString('es-PE')} />
      </KpiGrid>

      <LineTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'manage', label: `Administrar (${stats.items})`, short: 'Administrar' },
          { value: 'preview', label: 'Vista previa en la App', short: 'Vista previa' }
        ]}
      />

      {message && (
        <div className={`tut-adm-message tut-adm-message--${message.type}`} role="status">
          <UiIcon name={message.type === 'success' ? 'checkCircle' : 'alert'} size={18} />
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} aria-label="Cerrar aviso"><UiIcon name="close" size={14} /></button>
        </div>
      )}

      {tab === 'manage' && (
        sections.length === 0 ? (
          <section className="tut-adm-empty">
            <span className="tut-adm-empty__icon"><UiIcon name="video" size={34} strokeWidth={1.8} /></span>
            <h2>Crea tu primera sección</h2>
            <ol>
              <li><b>Crea una sección</b> con su nombre y descripción, por ejemplo “Cómo usar la App” o “Beneficios Ganagas”.</li>
              <li><b>Agrega tutoriales</b>: sube el video (o pega un enlace de YouTube), un PDF o un enlace, con su portada.</li>
              <li>Los clientes los ven en <b>Videotutoriales y Beneficios</b>, en el inicio de su App.</li>
            </ol>
            <UiButton icon="plus" onClick={() => setSectionModal({ open: true, section: null })}>Crear sección</UiButton>
          </section>
        ) : (
          <div className="tut-adm-sections">
            {sections.map((section, sIndex) => (
              <section key={section.id} className={`tut-adm-section ${section.is_active ? '' : 'is-inactive'}`}>
                <header className="tut-adm-section__head">
                  <span className="tut-adm-order" aria-label="Orden de la sección">
                    <button type="button" onClick={() => moveSection(sIndex, -1)} disabled={sIndex === 0 || Boolean(busyKey)} aria-label={`Subir sección ${section.name}`}>
                      <UiIcon name="chevronUp" size={16} strokeWidth={2.6} />
                    </button>
                    <button type="button" onClick={() => moveSection(sIndex, 1)} disabled={sIndex === sections.length - 1 || Boolean(busyKey)} aria-label={`Bajar sección ${section.name}`}>
                      <UiIcon name="chevronDown" size={16} strokeWidth={2.6} />
                    </button>
                  </span>
                  <div className="tut-adm-section__titles">
                    <h2>
                      {section.name}
                      {!section.is_active && <StatusBadge tone="gray" size="sm">Oculta</StatusBadge>}
                    </h2>
                    {section.description && <p>{section.description}</p>}
                    <span className="tut-adm-section__count">
                      {section.items.length} tutorial{section.items.length === 1 ? '' : 'es'}
                      {section.items.length > 0 && ` · ${section.items.filter((i) => i.is_active).length} publicado${section.items.filter((i) => i.is_active).length === 1 ? '' : 's'}`}
                    </span>
                  </div>
                  <div className="tut-adm-section__tools">
                    <UiSwitch
                      size="sm"
                      checked={section.is_active}
                      disabled={busyKey === `section-${section.id}`}
                      onChange={(value) => toggleSection(section, value)}
                      label={section.is_active ? 'Visible' : 'Oculta'}
                      ariaLabel={`Mostrar la sección ${section.name} en la App`}
                    />
                    <UiButton size="sm" variant="outline" icon="plus" onClick={() => setItemModal({ open: true, item: null, sectionId: section.id })}>
                      Agregar tutorial
                    </UiButton>
                    <button type="button" className="tut-adm-icon-btn" onClick={() => setSectionModal({ open: true, section })} aria-label={`Editar sección ${section.name}`} title="Editar sección">
                      <UiIcon name="edit" size={16} />
                    </button>
                    <button type="button" className="tut-adm-icon-btn is-danger" onClick={() => setConfirm({ kind: 'section', target: section })} aria-label={`Eliminar sección ${section.name}`} title="Eliminar sección">
                      <UiIcon name="trash" size={16} />
                    </button>
                  </div>
                </header>

                {section.items.length === 0 ? (
                  <div className="tut-adm-section__empty">
                    <span>Esta sección aún no tiene tutoriales. Mientras esté vacía, el cliente no la ve.</span>
                    <UiButton size="sm" icon="plus" onClick={() => setItemModal({ open: true, item: null, sectionId: section.id })}>Agregar tutorial</UiButton>
                  </div>
                ) : (
                  <ul className="tut-adm-items">
                    {section.items.map((item, iIndex) => {
                      const type = CONTENT_TYPES[item.content_type];
                      return (
                        <li key={item.id} className={`tut-adm-item ${item.is_active ? '' : 'is-inactive'}`}>
                          <span className="tut-adm-order tut-adm-order--item">
                            <button type="button" onClick={() => moveItem(section, iIndex, -1)} disabled={iIndex === 0 || Boolean(busyKey)} aria-label={`Subir ${item.title}`}>
                              <UiIcon name="chevronUp" size={15} strokeWidth={2.6} />
                            </button>
                            <button type="button" onClick={() => moveItem(section, iIndex, 1)} disabled={iIndex === section.items.length - 1 || Boolean(busyKey)} aria-label={`Bajar ${item.title}`}>
                              <UiIcon name="chevronDown" size={15} strokeWidth={2.6} />
                            </button>
                          </span>
                          <button type="button" className="tut-adm-item__thumb" onClick={() => openPreview(item, section.name)} aria-label={`Ver ${item.title}`}>
                            <TutorialCover item={item} showBadges={false} />
                          </button>
                          <div className="tut-adm-item__info">
                            <strong>{item.title}</strong>
                            <span className="tut-adm-item__meta">
                              <StatusBadge tone={item.content_type === 'VIDEO' ? 'red' : item.content_type === 'PDF' ? 'amber' : 'violet'} size="sm" icon={type.icon}>
                                {type.label}
                              </StatusBadge>
                              <span>{describeSource(item)}</span>
                            </span>
                            <span className="tut-adm-item__meta tut-adm-item__meta--soft">
                              <UiIcon name="eye" size={13} /> {Number(item.view_count || 0).toLocaleString('es-PE')} vista{Number(item.view_count) === 1 ? '' : 's'}
                              <span aria-hidden="true">·</span>
                              {item.is_active ? `Publicado ${formatDate(item.published_at)}` : 'Oculto'}
                            </span>
                          </div>
                          <div className="tut-adm-item__tools">
                            <UiSwitch
                              size="sm"
                              checked={item.is_active}
                              disabled={busyKey === `item-${item.id}`}
                              onChange={(value) => toggleItem(item, value)}
                              ariaLabel={`Publicar ${item.title}`}
                              title={item.is_active ? 'Publicado: toca para ocultarlo' : 'Oculto: toca para publicarlo'}
                            />
                            <button type="button" className="tut-adm-icon-btn" onClick={() => openPreview(item, section.name)} aria-label={`Ver ${item.title}`} title="Ver como el cliente">
                              <UiIcon name={item.content_type === 'LINK' ? 'externalLink' : 'eye'} size={16} />
                            </button>
                            <button type="button" className="tut-adm-icon-btn" onClick={() => setItemModal({ open: true, item, sectionId: item.section_id })} aria-label={`Editar ${item.title}`} title="Editar">
                              <UiIcon name="edit" size={16} />
                            </button>
                            <button type="button" className="tut-adm-icon-btn is-danger" onClick={() => setConfirm({ kind: 'item', target: item })} aria-label={`Eliminar ${item.title}`} title="Eliminar">
                              <UiIcon name="trash" size={16} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ))}
            <p className="tut-adm-hint">
              <UiIcon name="infoOutline" size={15} /> El orden de esta lista es el orden en la App. En cada sección el cliente ve primero 4 tutoriales y el botón «Ver todos» cuando hay más.
            </p>
          </div>
        )
      )}

      {tab === 'preview' && (
        <div className="tut-adm-preview">
          <div className="tut-adm-phone">
            <div className="tut-adm-phone__bar">
              <UiIcon name="chevronLeft" size={20} strokeWidth={2.6} />
              <strong>Videotutoriales y Beneficios</strong>
            </div>
            <div className="tut-adm-phone__screen">
              {clientSections.length === 0 ? (
                <p className="tut-adm-phone__empty">Aún no hay tutoriales publicados. El cliente verá un mensaje de “Muy pronto”.</p>
              ) : (
                <TutorialCatalog
                  sections={clientSections}
                  onOpen={(item) => openPreview(item, sectionNameOf(item))}
                  onSeeAll={() => notify('success', 'En la App, «Ver todos» abre la lista completa de esa sección.')}
                />
              )}
            </div>
          </div>
          <p className="tut-adm-hint">
            <UiIcon name="infoOutline" size={15} /> Solo aparecen las secciones visibles con tutoriales publicados. Toca un tutorial para verlo como el cliente.
          </p>
        </div>
      )}

      <SectionFormModal
        open={sectionModal.open}
        section={sectionModal.section}
        onClose={() => setSectionModal({ open: false, section: null })}
        onSaved={async (_, text) => {
          setSectionModal({ open: false, section: null });
          notify('success', text);
          await load();
        }}
      />

      <TutorialFormModal
        open={itemModal.open}
        item={itemModal.item}
        sections={sections}
        defaultSectionId={itemModal.sectionId}
        onClose={() => setItemModal({ open: false, item: null, sectionId: null })}
        onSaved={async (_, text) => {
          setItemModal({ open: false, item: null, sectionId: null });
          notify('success', text);
          await load();
        }}
      />

      <ModalConfirmacion
        isOpen={Boolean(confirm)}
        onClose={() => !deleting && setConfirm(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        type="danger"
        title={confirm?.kind === 'section' ? 'Eliminar sección' : 'Eliminar tutorial'}
        confirmText="Eliminar"
      >
        {confirm?.kind === 'section' ? (
          <p>
            ¿Eliminar la sección <b>{confirm.target.name}</b>
            {confirm.target.items.length > 0 && <> y sus <b>{confirm.target.items.length} tutorial{confirm.target.items.length === 1 ? '' : 'es'}</b> (con sus videos, PDF y portadas)</>}?
            {' '}Esta acción no se puede deshacer. Si solo quieres esconderla, desactívala.
          </p>
        ) : (
          <p>
            ¿Eliminar <b>{confirm?.target.title}</b> y sus archivos? Esta acción no se puede deshacer.
            {' '}Si solo quieres esconderlo, desactívalo.
          </p>
        )}
      </ModalConfirmacion>

      {preview && (
        <TutorialViewer item={preview.item} sectionName={preview.sectionName} onClose={() => setPreview(null)} />
      )}
    </div>
  );
};

export default TutorialsSettingsPage;

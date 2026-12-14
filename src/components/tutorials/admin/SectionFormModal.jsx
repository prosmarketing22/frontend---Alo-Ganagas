import { useEffect, useState } from 'react';
import { UiModal, UiButton, UiSwitch } from '../../ui';
import { tutorialService } from '../../../services/tutorialService';
import { TUTORIAL_TEXT_LIMITS } from '../../../utils/tutorialMedia';
import '../../../styles/components/tutorialsAdmin.css';

const EMPTY = { name: '', description: '', is_active: true };

/** Crear o editar una sección de tutoriales (nombre, descripción y si se muestra) */
export const SectionFormModal = ({ open, section, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setForm(section
      ? { name: section.name || '', description: section.description || '', is_active: section.is_active }
      : EMPTY);
    setError(null);
  }, [open, section]);

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async (event) => {
    event?.preventDefault();
    if (!form.name.trim()) {
      setError('Escribe el nombre de la sección.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = { name: form.name.trim(), description: form.description.trim(), is_active: form.is_active };
      const response = section
        ? await tutorialService.updateSection(section.id, payload)
        : await tutorialService.createSection(payload);
      onSaved(response.data, section ? 'Sección guardada.' : `Sección "${response.data.name}" creada. Ahora agrégale tutoriales.`);
    } catch (err) {
      setError(err.message || 'No se pudo guardar la sección');
    } finally {
      setSaving(false);
    }
  };

  return (
    <UiModal
      open={open}
      onClose={onClose}
      busy={saving}
      size="sm"
      icon="layers"
      title={section ? 'Editar sección' : 'Nueva sección'}
      subtitle="Agrupa los tutoriales para que el cliente los encuentre fácil."
      footer={(
        <>
          <UiButton variant="ghost" onClick={onClose} disabled={saving}>Cancelar</UiButton>
          <UiButton icon="check" onClick={submit} loading={saving}>{section ? 'Guardar' : 'Crear sección'}</UiButton>
        </>
      )}
    >
      <form className="tut-adm-form" onSubmit={submit}>
        <label className="tut-adm-field">
          <span className="tut-adm-field__label">Nombre de la sección <b>*</b></span>
          <input
            className="tut-adm-input"
            value={form.name}
            maxLength={TUTORIAL_TEXT_LIMITS.sectionName}
            onChange={(e) => update('name', e.target.value)}
            placeholder="Ej.: Cómo usar la App"
            autoFocus
          />
          <span className="tut-adm-field__hint">{form.name.length}/{TUTORIAL_TEXT_LIMITS.sectionName}</span>
        </label>

        <label className="tut-adm-field">
          <span className="tut-adm-field__label">Descripción (opcional)</span>
          <textarea
            className="tut-adm-input tut-adm-textarea"
            value={form.description}
            maxLength={TUTORIAL_TEXT_LIMITS.sectionDescription}
            rows={3}
            onChange={(e) => update('description', e.target.value)}
            placeholder="Ej.: Aprende a hacer pedidos, pagar y usar tu billetera Ganagas."
          />
          <span className="tut-adm-field__hint">{form.description.length}/{TUTORIAL_TEXT_LIMITS.sectionDescription}</span>
        </label>

        <div className="tut-adm-field tut-adm-field--row">
          <UiSwitch
            checked={form.is_active}
            onChange={(value) => update('is_active', value)}
            label={form.is_active ? 'Visible para los clientes' : 'Oculta para los clientes'}
          />
        </div>

        {error && <p className="tut-adm-alert" role="alert">{error}</p>}
      </form>
    </UiModal>
  );
};

export default SectionFormModal;

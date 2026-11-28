import { useState, useEffect } from 'react';
import { PasswordInput } from '../common/PasswordInput';
import { useCustomerApi } from '../../hooks/useApi/useCustomerApi';
import { useAuth } from '../../features/auth/useAuth';
import { PaymentBehaviorPicker } from './PaymentBehaviorPicker';
import {
  DEFAULT_CREDIT_DAYS,
  DEFAULT_PAYMENT_BEHAVIOR,
  MAX_CREDIT_DAYS,
  canEditPaymentBehavior,
  describeRegistrar,
  formatDate,
  formatTime,
  getPaymentCondition
} from '../../utils/customerProfile';
import '../../styles/components/customerProfile.css';

const EMPTY_FORM = {
  full_name: '',
  email: '',
  phone: '',
  password: '',
  birth_date: '',
  dni: '',
  customer_type: 'PERSONA_NATURAL',
  address: '',
  district: '',
  reference: '',
  latitude: '',
  longitude: '',
  loyalty_level: 'BRONCE',
  payment_condition: 'CONTADO',
  credit_limit: '',
  credit_days: '',
  payment_behavior: DEFAULT_PAYMENT_BEHAVIOR,
  referrer_id: ''
};

const SectionTitle = ({ icon, children, aside }) => (
  <div className="cp-form-section-head">
    <h3 className="cp-form-section-title"><span aria-hidden="true">{icon}</span>{children}</h3>
    {aside}
  </div>
);

/**
 * Formulario de registro / edición de cliente.
 * La información de registro (quién, rol, fecha y hora) la asigna el sistema y no se edita.
 */
export const CustomerForm = ({ initialData, onSubmit, onCancel, loading }) => {
  const { getByReferralCode } = useCustomerApi();
  const { user, getUserRole } = useAuth();
  const role = getUserRole();
  const canRateBehavior = canEditPaymentBehavior(role);
  const isEdit = Boolean(initialData);

  const [referrerSearch, setReferrerSearch] = useState('');
  const [searchingReferrer, setSearchingReferrer] = useState(false);
  const [referrerFound, setReferrerFound] = useState(null);
  const [referrerError, setReferrerError] = useState('');
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!initialData) {
      setFormData(EMPTY_FORM);
      return;
    }
    const condition = getPaymentCondition(initialData.credit_limit);
    setFormData({
      full_name: initialData.full_name || '',
      email: initialData.email || '',
      phone: initialData.phone || '',
      password: '',
      birth_date: initialData.birth_date ? String(initialData.birth_date).split('T')[0] : '',
      dni: initialData.dni || '',
      customer_type: initialData.customer_type || 'PERSONA_NATURAL',
      address: initialData.address || '',
      district: initialData.district || '',
      reference: initialData.reference || '',
      latitude: initialData.latitude || '',
      longitude: initialData.longitude || '',
      loyalty_level: initialData.loyalty_level || 'BRONCE',
      payment_condition: condition,
      credit_limit: condition === 'CREDITO' ? String(parseFloat(initialData.credit_limit)) : '',
      credit_days: condition === 'CREDITO' ? String(initialData.credit_days || DEFAULT_CREDIT_DAYS) : '',
      payment_behavior: initialData.payment_behavior || DEFAULT_PAYMENT_BEHAVIOR,
      referrer_id: initialData.referrer_id || ''
    });
  }, [initialData]);

  const clearError = (name) => {
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    clearError(name);
  };

  const handleConditionChange = (e) => {
    const condition = e.target.value;
    setFormData((prev) => ({
      ...prev,
      payment_condition: condition,
      credit_limit: condition === 'CREDITO' ? prev.credit_limit : '',
      credit_days: condition === 'CREDITO' ? (prev.credit_days || String(DEFAULT_CREDIT_DAYS)) : ''
    }));
    setErrors((prev) => ({ ...prev, credit_limit: null, credit_days: null }));
  };

  const handleSearchReferrer = async () => {
    if (!referrerSearch.trim()) {
      setReferrerError('Ingrese un código de referido');
      return;
    }
    setSearchingReferrer(true);
    setReferrerError('');
    setReferrerFound(null);
    try {
      const customer = await getByReferralCode(referrerSearch.trim());
      if (customer) {
        setReferrerFound(customer);
        setFormData((prev) => ({ ...prev, referrer_id: customer.id }));
      } else {
        setReferrerError('No se encontró cliente con ese código');
      }
    } catch {
      setReferrerError('No se encontró cliente con ese código');
    } finally {
      setSearchingReferrer(false);
    }
  };

  const handleClearReferrer = () => {
    setReferrerSearch('');
    setReferrerFound(null);
    setReferrerError('');
    setFormData((prev) => ({ ...prev, referrer_id: '' }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.full_name.trim()) newErrors.full_name = 'El nombre es requerido';
    if (!formData.email.trim()) newErrors.email = 'El email es requerido';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'El email no es válido';
    if (!isEdit && !formData.password) newErrors.password = 'La contraseña es requerida';
    if (!formData.address.trim()) newErrors.address = 'La dirección es requerida';

    if (formData.payment_condition === 'CREDITO') {
      const limit = parseFloat(formData.credit_limit);
      const days = Number(formData.credit_days);
      if (!(limit > 0)) newErrors.credit_limit = 'Ingrese un límite de crédito mayor a 0';
      if (!Number.isInteger(days) || days < 1 || days > MAX_CREDIT_DAYS) {
        newErrors.credit_days = `Ingrese de 1 a ${MAX_CREDIT_DAYS} días`;
      }
      const debt = parseFloat(initialData?.pending_debt) || 0;
      if (limit > 0 && limit < debt) {
        newErrors.credit_limit = `El límite no puede ser menor a la deuda actual (S/ ${debt.toFixed(2)})`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const { payment_condition, password, ...rest } = formData;
    const isCredit = payment_condition === 'CREDITO';
    const dataToSend = {
      ...rest,
      credit_limit: isCredit ? parseFloat(formData.credit_limit) : 0,
      credit_days: isCredit ? Number(formData.credit_days) : 0,
      referrer_id: formData.referrer_id || null
    };
    if (password) dataToSend.password = password;
    // Solo Gerencia envía la calificación; para Base la define el sistema / Gerencia
    if (!canRateBehavior) delete dataToSend.payment_behavior;

    onSubmit(dataToSend);
  };

  const isCredit = formData.payment_condition === 'CREDITO';
  const inputClass = (name) => `customers-form-input ${errors[name] ? 'customers-form-input--error' : ''}`;

  return (
    <form onSubmit={handleSubmit} className="customers-form cp-form" noValidate>
      {/* ---------- Datos de usuario ---------- */}
      <section className="cp-form-section">
        <SectionTitle icon="👤">Datos de Usuario</SectionTitle>
        <div className="customers-form-row">
          <div className="customers-form-group">
            <label className="customers-form-label">Nombre Completo *</label>
            <input type="text" name="full_name" value={formData.full_name} onChange={handleChange}
              className={inputClass('full_name')} placeholder="Nombre completo del cliente" />
            {errors.full_name && <span className="customers-form-error">{errors.full_name}</span>}
          </div>
          <div className="customers-form-group">
            <label className="customers-form-label">DNI / RUC</label>
            <input type="text" name="dni" value={formData.dni} onChange={handleChange}
              className="customers-form-input" placeholder="12345678" />
          </div>
        </div>

        <div className="customers-form-row">
          <div className="customers-form-group">
            <label className="customers-form-label">Email *</label>
            <input type="email" name="email" value={formData.email} onChange={handleChange}
              className={inputClass('email')} placeholder="correo@ejemplo.com" />
            {errors.email && <span className="customers-form-error">{errors.email}</span>}
          </div>
          <div className="customers-form-group">
            <label className="customers-form-label">Fecha de Nacimiento</label>
            <input type="date" name="birth_date" value={formData.birth_date} onChange={handleChange}
              className="customers-form-input" />
          </div>
        </div>

        <div className="customers-form-row">
          <div className="customers-form-group">
            <label className="customers-form-label">Teléfono</label>
            <input type="tel" name="phone" value={formData.phone} onChange={handleChange}
              className="customers-form-input" placeholder="999 888 777" />
          </div>
          <div className="customers-form-group">
            <label className="customers-form-label">{isEdit ? 'Nueva Contraseña' : 'Contraseña *'}</label>
            <PasswordInput name="password" value={formData.password} onChange={handleChange}
              className={inputClass('password')} placeholder={isEdit ? 'Dejar vacío para mantener' : 'Contraseña'}
              autoComplete="new-password" />
            {errors.password && <span className="customers-form-error">{errors.password}</span>}
          </div>
        </div>
      </section>

      {/* ---------- Datos del cliente ---------- */}
      <section className="cp-form-section">
        <SectionTitle icon="🏢">Datos del Cliente</SectionTitle>
        <div className="customers-form-row">
          <div className="customers-form-group">
            <label className="customers-form-label">Tipo de Cliente *</label>
            <select name="customer_type" value={formData.customer_type} onChange={handleChange} className="customers-form-select">
              <option value="PERSONA_NATURAL">Persona</option>
              <option value="NEGOCIO">Negocio</option>
            </select>
          </div>
          <div className="customers-form-group">
            <label className="customers-form-label">Nivel</label>
            <select name="loyalty_level" value={formData.loyalty_level} onChange={handleChange}
              className="customers-form-select" disabled={!isEdit}>
              <option value="BRONCE">🥉 Bronce</option>
              <option value="PLATA">🥈 Plata</option>
              <option value="ORO">🥇 Oro</option>
            </select>
          </div>
        </div>

        <div className="customers-form-group">
          <label className="customers-form-label">Dirección *</label>
          <input type="text" name="address" value={formData.address} onChange={handleChange}
            className={inputClass('address')} placeholder="Jr. Lima 456, Huamanga" />
          {errors.address && <span className="customers-form-error">{errors.address}</span>}
        </div>

        <div className="customers-form-row">
          <div className="customers-form-group">
            <label className="customers-form-label">Distrito</label>
            <input type="text" name="district" value={formData.district} onChange={handleChange}
              className="customers-form-input" placeholder="Huamanga" />
          </div>
          <div className="customers-form-group">
            <label className="customers-form-label">Referencia</label>
            <input type="text" name="reference" value={formData.reference} onChange={handleChange}
              className="customers-form-input" placeholder="Frente a la plaza" />
          </div>
        </div>

        <div className="customers-form-group">
          <label className="customers-form-label">Referidor {isEdit ? '' : '(buscar por código)'}</label>
          {!isEdit ? (
            <>
              <div className="customers-referrer-search">
                <input type="text" value={referrerSearch}
                  onChange={(e) => setReferrerSearch(e.target.value.toUpperCase())}
                  className="customers-form-input" placeholder="Ej: ALO-00001" disabled={!!referrerFound} />
                {!referrerFound ? (
                  <button type="button" onClick={handleSearchReferrer} className="customers-btn customers-btn--primary" disabled={searchingReferrer}>
                    {searchingReferrer ? '...' : 'Buscar'}
                  </button>
                ) : (
                  <button type="button" onClick={handleClearReferrer} className="customers-btn customers-btn--secondary">
                    Quitar
                  </button>
                )}
              </div>
              {referrerError && <span className="customers-form-error">{referrerError}</span>}
              {referrerFound && (
                <div className="customers-referrer-found">
                  <span className="customers-referrer-found-icon">✓</span>
                  <span className="customers-referrer-found-name">{referrerFound.full_name}</span>
                  <span className="customers-referrer-found-code">{referrerFound.referral_code}</span>
                </div>
              )}
            </>
          ) : (
            <div className="customers-referrer-readonly">
              {initialData.referrer_name ? (
                <>
                  <span>{initialData.referrer_name}</span>
                  {initialData.referrer_code && <span className="customers-referral-code">{initialData.referrer_code}</span>}
                </>
              ) : (
                <span className="customers-referrer-none">Sin referidor</span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ---------- Información comercial y de pago ---------- */}
      <section className="cp-form-section cp-form-section--highlight">
        <SectionTitle icon="💳">Información Comercial y de Pago</SectionTitle>

        <div className="customers-form-row">
          <div className="customers-form-group">
            <label className="customers-form-label">Condición de Pago *</label>
            <select name="payment_condition" value={formData.payment_condition} onChange={handleConditionChange}
              className="customers-form-select">
              <option value="CONTADO">💵 Contado</option>
              <option value="CREDITO">💳 Crédito</option>
            </select>
          </div>
          <div className="customers-form-group">
            <label className="customers-form-label">Límite de Crédito {isCredit ? '*' : ''}</label>
            <div className="cp-input-affix">
              <span className="cp-input-prefix">S/</span>
              <input type="number" name="credit_limit" value={formData.credit_limit} onChange={handleChange}
                className={inputClass('credit_limit')} min="0" step="0.01"
                placeholder={isCredit ? '0.00' : 'No aplica (contado)'} disabled={!isCredit} />
            </div>
            {errors.credit_limit && <span className="customers-form-error">{errors.credit_limit}</span>}
          </div>
        </div>

        <div className="customers-form-row">
          <div className="customers-form-group">
            <label className="customers-form-label">Días de Crédito Autorizados {isCredit ? '*' : ''}</label>
            <div className="cp-input-affix">
              <input type="number" name="credit_days" value={formData.credit_days} onChange={handleChange}
                className={inputClass('credit_days')} min="1" max={MAX_CREDIT_DAYS} step="1"
                placeholder={isCredit ? String(DEFAULT_CREDIT_DAYS) : 'No aplica'} disabled={!isCredit} />
              <span className="cp-input-suffix">días</span>
            </div>
            {errors.credit_days && <span className="customers-form-error">{errors.credit_days}</span>}
          </div>
          <div className="customers-form-group cp-form-hint">
            <span className="cp-hint-icon">ℹ️</span>
            <span>
              {isCredit
                ? 'Cada pedido a crédito vence según estos días, contados desde la fecha del pedido.'
                : 'Cliente al contado: paga al recibir su pedido.'}
            </span>
          </div>
        </div>

        <div className="customers-form-group">
          <label className="customers-form-label">Comportamiento de Pago *</label>
          <PaymentBehaviorPicker
            value={formData.payment_behavior}
            onChange={(value) => setFormData((prev) => ({ ...prev, payment_behavior: value }))}
            readOnly={!canRateBehavior}
            compact
          />
        </div>
      </section>

      {/* ---------- Información de registro (automática, no editable) ---------- */}
      <section className="cp-form-section cp-form-section--muted">
        <SectionTitle icon="🗓️" aside={<span className="cp-chip cp-chip--info">Se completa automáticamente</span>}>
          Información de Registro
        </SectionTitle>
        <div className="customers-form-row">
          <div className="customers-form-group">
            <label className="customers-form-label">Fecha y hora de registro</label>
            <div className="cp-readonly-field">
              📅 {isEdit
                ? `${formatDate(initialData.date_time_registration)} · ${formatTime(initialData.date_time_registration)}`
                : 'Se registra al guardar'}
            </div>
          </div>
          <div className="customers-form-group">
            <label className="customers-form-label">Registrado por</label>
            <div className="cp-readonly-field">
              👤 {isEdit
                ? describeRegistrar(initialData.registered_by_name, initialData.registration_role)
                : describeRegistrar(user?.full_name || 'Usuario actual', role)}
            </div>
          </div>
        </div>
      </section>

      <div className="customers-form-actions">
        <button type="button" onClick={onCancel} className="customers-btn customers-btn--secondary" disabled={loading}>
          Cancelar
        </button>
        <button type="submit" className="customers-btn customers-btn--primary" disabled={loading}>
          {loading ? 'Guardando...' : (isEdit ? 'Guardar cambios' : 'Guardar Cliente')}
        </button>
      </div>
    </form>
  );
};

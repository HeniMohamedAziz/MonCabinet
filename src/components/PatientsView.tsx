import { useState, useEffect } from 'react';
import PatientProfileModal from './PatientProfileModal';
import FieldManagerPanel from './FieldManagerPanel';
import { networkService } from '../services/NetworkService';
import { useTranslation } from '../i18n/context';

type Patient = {
  id: string; nationalId?: string; firstName: string; lastName: string;
  dob?: number; phone?: string; gender?: string; bloodType?: string;
  allergies?: string; chronicConditions?: string; address?: string;
  createdAt: number; updatedAt?: number; updatedBy?: string | null; flag?: string | null;
};

type FieldType = 'text' | 'number' | 'textarea' | 'select' | 'date' | 'boolean';

type FieldDefinition = {
  id: string;
  label: string;
  fieldType: FieldType;
  isRequired: number;
  placeholder?: string | null;
  helpText?: string | null;
  optionsJson?: string | null;
  section?: string | null;
};

interface PatientsViewProps {
  role?: 'doctor' | 'secretary';
}

export default function PatientsView({ role = 'doctor' }: PatientsViewProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [filtered, setFiltered] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showFieldManager, setShowFieldManager] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [newPatient, setNewPatient] = useState({
    firstName: '', lastName: '', phone: '', gender: '', bloodType: '',
    nationalId: '', allergies: '', chronicConditions: '', address: '',
  });
  const [expanded, setExpanded] = useState(false);
  const { t } = useTranslation();

  // Global field definitions for the add form
  const [globalDefs, setGlobalDefs] = useState<FieldDefinition[]>([]);
  const [globalValues, setGlobalValues] = useState<Record<string, string>>({});

  // Patient-specific field definition form (visible inside add-patient form)
  const [showAddSpecific, setShowAddSpecific] = useState(false);
  const [specificForms, setSpecificForms] = useState<{
    label: string; fieldType: FieldType; placeholder: string; optionsJson: string;
  }[]>([]);

  useEffect(() => { loadPatients(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(
      q ? patients.filter(p =>
        `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
        (p.phone ?? '').includes(q) ||
        (p.nationalId ?? '').includes(q)
      ) : patients
    );
  }, [search, patients]);

  // Load global field definitions whenever the add patient form opens
  useEffect(() => {
    if (showAddForm) {
      networkService.invoke('fields:getDefinitions').then((defs: FieldDefinition[]) => {
        setGlobalDefs(defs);
        const init: Record<string, string> = {};
        defs.forEach(d => { init[d.id] = ''; });
        setGlobalValues(init);
      }).catch(console.error);
    } else {
      setGlobalDefs([]);
      setGlobalValues({});
      setShowAddSpecific(false);
      setSpecificForms([]);
    }
  }, [showAddForm]);

  const loadPatients = async () => {
    setLoading(true);
    try { setPatients(await networkService.invoke('patients:getAll')); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleAddPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatient.firstName || !newPatient.lastName) return;
    const created = await networkService.invoke('patients:create', newPatient);

    // Save custom fields without blocking list refresh on failure
    try {
      // Save global field values
      const valuesToSave = Object.entries(globalValues)
        .filter(([, v]) => v !== '')
        .map(([fieldDefinitionId, valueText]) => ({ fieldDefinitionId, valueText }));
      if (valuesToSave.length > 0) {
        await networkService.invoke('fields:bulkUpsertValues', { patientId: created.id, values: valuesToSave });
      }

      // Create patient-specific field definitions
      for (const sf of specificForms) {
        if (!sf.label) continue;
        await networkService.invoke('fields:createDefinition', {
          label: sf.label,
          fieldType: sf.fieldType,
          placeholder: sf.placeholder || null,
          optionsJson: sf.fieldType === 'select' && sf.optionsJson
            ? JSON.stringify(sf.optionsJson.split(',').map((s: string) => s.trim()).filter(Boolean))
            : null,
          patientId: created.id,
          sortOrder: globalDefs.length,
        });
      }
    } catch (fieldErr) {
      console.error('[fields] Error saving custom fields for new patient:', fieldErr);
    }

    // Always reset form and refresh list
    setShowAddForm(false);
    setExpanded(false);
    setNewPatient({ firstName: '', lastName: '', phone: '', gender: '', bloodType: '', nationalId: '', allergies: '', chronicConditions: '', address: '' });
    setSpecificForms([]);
    loadPatients();
  };


  const genderBadge = (g?: string) => {
    if (!g) return null;
    const color = g === 'Male' ? '#3b82f6' : g === 'Female' ? '#ec4899' : '#8b5cf6';
    return <span style={{ background: color + '20', color, borderRadius: 'var(--radius-full)', padding: '0.15rem 0.6rem', fontSize: '0.75rem', fontWeight: 600 }}>{g}</span>;
  };

  const renderGlobalFieldInput = (def: FieldDefinition) => {
    const val = globalValues[def.id] ?? '';
    const set = (v: string) => setGlobalValues(prev => ({ ...prev, [def.id]: v }));

    if (def.fieldType === 'boolean') {
      return (
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.625rem 0.875rem', background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontSize: '0.875rem' }}>
          <input type="checkbox" checked={val === 'true'} onChange={e => set(e.target.checked ? 'true' : 'false')} style={{ accentColor: 'var(--color-primary)' }} />
          {def.label}{def.isRequired === 1 && <span style={{ color: 'var(--color-danger)' }}>*</span>}
        </label>
      );
    }
    if (def.fieldType === 'select') {
      let options: string[] = [];
      try { options = def.optionsJson ? JSON.parse(def.optionsJson) : []; } catch { /* */ }
      return (
        <select className="input" value={val} onChange={e => set(e.target.value)} required={def.isRequired === 1}>
          <option value="">{def.label}{def.isRequired === 1 ? ' *' : ''}</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    }
    if (def.fieldType === 'textarea') {
      return <textarea className="input" rows={2} style={{ resize: 'vertical', gridColumn: '1 / -1' }} placeholder={def.placeholder ?? def.label + (def.isRequired === 1 ? ' *' : '')} value={val} onChange={e => set(e.target.value)} required={def.isRequired === 1} />;
    }
    return (
      <input
        className="input"
        type={def.fieldType === 'number' ? 'number' : def.fieldType === 'date' ? 'date' : 'text'}
        placeholder={def.placeholder ?? def.label + (def.isRequired === 1 ? ' *' : '')}
        value={val}
        onChange={e => set(e.target.value)}
        required={def.isRequired === 1}
      />
    );
  };

  return (
    <div>
      {/* Top header */}
      <div className="top-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h1>{t('patients.title')}</h1>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {role === 'doctor' && (
            <button
              className="btn btn-glass"
              style={{ fontSize: '0.82rem' }}
              onClick={() => { setShowFieldManager(v => !v); setShowAddForm(false); }}
            >
              {showFieldManager ? `✕ ${t('common.close')}` : `⚙️ ${t('nav.customFields')}`}
            </button>
          )}
          <button
            className="btn btn-primary"
            onClick={() => { setShowAddForm(v => !v); setExpanded(false); setShowFieldManager(false); }}
          >
            {showAddForm ? t('common.cancel') : `+ ${t('patients.addBtn')}`}
          </button>
        </div>
      </div>

      {/* Field Manager (Doctor only) */}
      {showFieldManager && role === 'doctor' && (
        <FieldManagerPanel onClose={() => setShowFieldManager(false)} />
      )}

      {/* Add Patient Form */}
      {showAddForm && (
        <div className="glass-panel animate-in" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{t('patients.addBtn')}</h3>
          <form onSubmit={handleAddPatient}>
            {/* Standard fields */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <input className="input" placeholder={`${t('patients.fields.firstName')} *`} value={newPatient.firstName}
                onChange={e => setNewPatient({ ...newPatient, firstName: e.target.value })} required />
              <input className="input" placeholder={`${t('patients.fields.lastName')} *`} value={newPatient.lastName}
                onChange={e => setNewPatient({ ...newPatient, lastName: e.target.value })} required />
              <input className="input" placeholder={t('patients.fields.phone')} value={newPatient.phone}
                onChange={e => setNewPatient({ ...newPatient, phone: e.target.value })} />
              <input className="input" placeholder={t('patients.fields.id')} value={newPatient.nationalId}
                onChange={e => setNewPatient({ ...newPatient, nationalId: e.target.value })} />
              <select className="input" value={newPatient.gender}
                onChange={e => setNewPatient({ ...newPatient, gender: e.target.value })}>
                <option value="">{t('patients.fields.gender')}</option>
                <option>Male</option><option>Female</option><option>Other</option>
              </select>
              <select className="input" value={newPatient.bloodType}
                onChange={e => setNewPatient({ ...newPatient, bloodType: e.target.value })}>
                <option value="">{t('patients.fields.blood')}</option>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(b => <option key={b}>{b}</option>)}
              </select>
            </div>

            {/* Medical details (expandable) */}
            {!expanded && (
              <button type="button" className="btn btn-glass" style={{ marginBottom: '0.75rem', fontSize: '0.8rem' }} onClick={() => setExpanded(true)}>
                + {t('patients.fields.allergies')} / {t('patients.fields.chronic')}
              </button>
            )}
            {expanded && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <input className="input" placeholder={t('patients.fields.allergies')} value={newPatient.allergies}
                  onChange={e => setNewPatient({ ...newPatient, allergies: e.target.value })} />
                <input className="input" placeholder={t('patients.fields.chronic')} value={newPatient.chronicConditions}
                  onChange={e => setNewPatient({ ...newPatient, chronicConditions: e.target.value })} />
                <input className="input" style={{ gridColumn: '1 / -1' }} placeholder={t('patients.fields.address')} value={newPatient.address}
                  onChange={e => setNewPatient({ ...newPatient, address: e.target.value })} />
              </div>
            )}

            {/* Global custom fields */}
            {globalDefs.length > 0 && (
              <div style={{ marginBottom: '0.75rem' }}>
                <p style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '0.4rem' }}>
                  Custom Fields
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.6rem' }}>
                  {globalDefs.map(def => (
                    <div key={def.id}>
                      {renderGlobalFieldInput(def)}
                      {def.helpText && (
                        <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', margin: '0.15rem 0 0' }}>{def.helpText}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Patient-specific fields */}
            {specificForms.length > 0 && (
              <div style={{ marginBottom: '0.75rem' }}>
                <p style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-warning)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '0.4rem' }}>
                  Patient-Specific Fields (will be created for this patient only)
                </p>
                {specificForms.map((sf, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '0.5rem', marginBottom: '0.5rem', padding: '0.65rem', background: 'var(--color-warning)0a', border: '1px solid var(--color-warning)30', borderRadius: 'var(--radius-md)' }}>
                    <input className="input" placeholder="Field Label *" value={sf.label}
                      onChange={e => setSpecificForms(prev => prev.map((f, i) => i === idx ? { ...f, label: e.target.value } : f))} required />
                    <select className="input" value={sf.fieldType}
                      onChange={e => setSpecificForms(prev => prev.map((f, i) => i === idx ? { ...f, fieldType: e.target.value as FieldType } : f))}>
                      {(['text', 'number', 'textarea', 'select', 'date', 'boolean'] as FieldType[]).map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    <input className="input" placeholder="Placeholder (optional)" value={sf.placeholder}
                      onChange={e => setSpecificForms(prev => prev.map((f, i) => i === idx ? { ...f, placeholder: e.target.value } : f))} />
                    {sf.fieldType === 'select' && (
                      <input className="input" style={{ gridColumn: '1 / -1' }} placeholder="Options: A, B, C" value={sf.optionsJson}
                        onChange={e => setSpecificForms(prev => prev.map((f, i) => i === idx ? { ...f, optionsJson: e.target.value } : f))} />
                    )}
                    <button type="button" className="btn btn-glass"
                      style={{ fontSize: '0.75rem', color: 'var(--color-danger)', borderColor: 'var(--color-danger)40' }}
                      onClick={() => setSpecificForms(prev => prev.filter((_, i) => i !== idx))}>
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add specific field button */}
            <div style={{ marginBottom: '0.85rem' }}>
              {!showAddSpecific ? (
                <button type="button" className="btn btn-glass"
                  style={{ fontSize: '0.78rem', borderStyle: 'dashed', color: 'var(--color-warning)', borderColor: 'var(--color-warning)50' }}
                  onClick={() => setSpecificForms(prev => [...prev, { label: '', fieldType: 'text', placeholder: '', optionsJson: '' }])}>
                  + Add Specific Field
                </button>
              ) : null}
            </div>

            <button className="btn btn-primary" type="submit">{t('common.save')}</button>
          </form>
        </div>
      )}

      {/* Search Bar */}
      <div style={{ marginBottom: '1rem' }}>
        <input className="input" placeholder={`🔍  ${t('patients.searchRow')}`} value={search}
          onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Patient Table */}
      <div className="glass-panel animate-in" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>{t('common.loading')}</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>👤</div>
            <p>{t('patients.emptyState')}</p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead style={{ background: 'var(--bg-surface-hover)' }}>
              <tr>
                {[t('patients.fields.name'), t('patients.flag'), t('patients.fields.gender'), t('patients.fields.phone'), t('patients.fields.chronic'), 'Updated', t('patients.updatedBy')].map((h, index) => (
                  <th key={index} style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border-color)', textAlign: 'start' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => (
                <tr key={p.id}
                  onClick={() => setSelectedPatient(p)}
                  style={{ borderBottom: i < filtered.length - 1 ? '1px solid var(--border-color)' : 'none', cursor: 'pointer', transition: 'background 0.12s' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-surface-hover)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <td style={{ padding: '0.85rem 1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={{
                        width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                        background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.8rem', fontWeight: 700, color: '#fff',
                      }}>{p.firstName[0]}{p.lastName[0]}</div>
                      <div>
                        <div style={{ fontWeight: 600 }}>{p.firstName} {p.lastName}</div>
                        {p.nationalId && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.nationalId}</div>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '0.85rem 1rem' }}>
                    {p.flag ? (
                      <span style={{
                        background: 'linear-gradient(135deg, #f59e0b18, #ef444418)',
                        color: '#f59e0b',
                        border: '1px solid #f59e0b40',
                        borderRadius: 'var(--radius-full)',
                        padding: '0.15rem 0.6rem',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}>
                        🚩 {p.flag}
                      </span>
                    ) : '—'}
                  </td>
                  <td style={{ padding: '0.85rem 1rem' }}>{genderBadge(p.gender)}</td>
                  <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>{p.phone ?? '—'}</td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.8rem', color: 'var(--text-muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.chronicConditions ?? '—'}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    {p.updatedAt ? new Date(p.updatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }) : new Date(p.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.75rem' }}>
                    {p.updatedBy ? (
                      <span style={{ color: p.updatedBy === 'doctor' ? 'var(--color-primary)' : 'var(--color-secondary)', fontWeight: 600 }}>
                        {p.updatedBy === 'doctor' ? '🩺' : '🗂️'} {p.updatedBy}
                      </span>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Patient Profile Modal */}
      {selectedPatient && (
        <PatientProfileModal
          patient={selectedPatient}
          role={role}
          onClose={() => { setSelectedPatient(null); loadPatients(); }}
        />
      )}
    </div>
  );
}

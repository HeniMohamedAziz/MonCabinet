import { useState, useEffect, useRef } from 'react';
import { networkService } from '../services/NetworkService';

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
  sortOrder: number;
  patientId?: string | null; // null = global
};

type FieldValue = {
  id: string;
  patientId: string;
  fieldDefinitionId: string;
  valueText?: string | null;
};

interface CustomFieldsSectionProps {
  patientId: string;
  role: 'doctor' | 'secretary';
}

const defaultSpecificForm = {
  label: '',
  fieldType: 'text' as FieldType,
  placeholder: '',
  helpText: '',
  optionsJson: '',
};

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: '📝 Text',
  number: '🔢 Number',
  textarea: '📄 Long Text',
  select: '📋 Select',
  date: '📅 Date',
  boolean: '☑️ Yes / No',
};

export default function CustomFieldsSection({ patientId, role }: CustomFieldsSectionProps) {
  const [definitions, setDefinitions] = useState<FieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddSpecific, setShowAddSpecific] = useState(false);
  const [specificForm, setSpecificForm] = useState(defaultSpecificForm);
  const [savingSpecific, setSavingSpecific] = useState(false);
  // Track which fields are being edited and their dirty values
  const [dirtyValues, setDirtyValues] = useState<Record<string, string>>({});
  const [savingFieldId, setSavingFieldId] = useState<string | null>(null);
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    load();
  }, [patientId]);

  const load = async () => {
    setLoading(true);
    try {
      const [defs, vals]: [FieldDefinition[], FieldValue[]] = await Promise.all([
        networkService.invoke('fields:getDefinitions', patientId),
        networkService.invoke('fields:getValues', patientId),
      ]);
      setDefinitions(defs);
      const valMap: Record<string, string> = {};
      for (const v of vals) {
        valMap[v.fieldDefinitionId] = v.valueText ?? '';
      }
      setDirtyValues(valMap);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleValueChange = (fieldId: string, val: string) => {
    setDirtyValues(prev => ({ ...prev, [fieldId]: val }));
    // Debounced auto-save
    if (saveTimers.current[fieldId]) clearTimeout(saveTimers.current[fieldId]);
    saveTimers.current[fieldId] = setTimeout(() => saveValue(fieldId, val), 800);
  };

  const saveValue = async (fieldId: string, val: string) => {
    setSavingFieldId(fieldId);
    try {
      await networkService.invoke('fields:upsertValue', {
        patientId,
        fieldDefinitionId: fieldId,
        valueText: val,
      });
    } catch (e) {
      console.error(e);
    } finally {
      setSavingFieldId(null);
    }
  };

  const handleBoolChange = async (fieldId: string, checked: boolean) => {
    const val = checked ? 'true' : 'false';
    setDirtyValues(prev => ({ ...prev, [fieldId]: val }));
    await saveValue(fieldId, val);
  };

  const handleAddSpecific = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!specificForm.label) return;
    setSavingSpecific(true);
    try {
      await networkService.invoke('fields:createDefinition', {
        label: specificForm.label,
        fieldType: specificForm.fieldType,
        placeholder: specificForm.placeholder || null,
        helpText: specificForm.helpText || null,
        optionsJson: specificForm.fieldType === 'select' && specificForm.optionsJson
          ? JSON.stringify(specificForm.optionsJson.split(',').map(s => s.trim()).filter(Boolean))
          : null,
        patientId,
        sortOrder: definitions.length,
      });
      setSpecificForm(defaultSpecificForm);
      setShowAddSpecific(false);
      await load();
    } finally {
      setSavingSpecific(false);
    }
  };

  const renderInput = (def: FieldDefinition) => {
    const val = dirtyValues[def.id] ?? '';
    const isSaving = savingFieldId === def.id;

    const baseStyle: React.CSSProperties = {
      width: '100%',
      opacity: isSaving ? 0.7 : 1,
      transition: 'opacity 0.2s',
    };

    if (def.fieldType === 'boolean') {
      return (
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', paddingTop: '0.3rem' }}>
          <input
            type="checkbox"
            checked={val === 'true'}
            onChange={e => handleBoolChange(def.id, e.target.checked)}
            style={{ accentColor: 'var(--color-primary)', width: 16, height: 16 }}
          />
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {val === 'true' ? 'Yes' : 'No'}
          </span>
          {isSaving && <span style={{ fontSize: '0.7rem', color: 'var(--color-primary)' }}>saving…</span>}
        </label>
      );
    }

    if (def.fieldType === 'select') {
      let options: string[] = [];
      try { options = def.optionsJson ? JSON.parse(def.optionsJson) : []; } catch { /* */ }
      return (
        <div style={{ position: 'relative', ...baseStyle }}>
          <select
            className="input"
            value={val}
            onChange={e => handleValueChange(def.id, e.target.value)}
          >
            <option value="">— Select —</option>
            {options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
          {isSaving && <span style={{ position: 'absolute', right: 32, top: '50%', transform: 'translateY(-50%)', fontSize: '0.7rem', color: 'var(--color-primary)' }}>saving…</span>}
        </div>
      );
    }

    if (def.fieldType === 'textarea') {
      return (
        <div style={{ position: 'relative', ...baseStyle }}>
          <textarea
            className="input"
            rows={2}
            style={{ resize: 'vertical' }}
            value={val}
            placeholder={def.placeholder ?? ''}
            onChange={e => handleValueChange(def.id, e.target.value)}
          />
          {isSaving && <span style={{ position: 'absolute', right: 8, bottom: 6, fontSize: '0.7rem', color: 'var(--color-primary)' }}>saving…</span>}
        </div>
      );
    }

    return (
      <div style={{ position: 'relative', ...baseStyle }}>
        <input
          className="input"
          type={def.fieldType === 'number' ? 'number' : def.fieldType === 'date' ? 'date' : 'text'}
          value={val}
          placeholder={def.placeholder ?? ''}
          onChange={e => handleValueChange(def.id, e.target.value)}
        />
        {isSaving && <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '0.7rem', color: 'var(--color-primary)' }}>saving…</span>}
      </div>
    );
  };

  if (loading) {
    return (
      <div style={{ padding: '1rem 0', color: 'var(--text-muted)', fontSize: '0.875rem' }}>Loading custom fields…</div>
    );
  }

  // Group by section
  const sections: Record<string, FieldDefinition[]> = {};
  for (const def of definitions) {
    const sec = def.section || '';
    if (!sections[sec]) sections[sec] = [];
    sections[sec].push(def);
  }
  const sectionKeys = Object.keys(sections).sort((a, b) => (a || 'zzz').localeCompare(b || 'zzz'));

  return (
    <div style={{ marginTop: '1.5rem' }}>
      {/* Section header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{
            display: 'inline-block', width: 3, height: 18,
            background: 'linear-gradient(to bottom, var(--color-primary), var(--color-secondary))',
            borderRadius: 2,
          }} />
          <h4 style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Custom Fields
          </h4>
        </div>
        <button
          className="btn btn-glass"
          style={{ fontSize: '0.75rem', padding: '0.25rem 0.65rem' }}
          onClick={() => setShowAddSpecific(v => !v)}
        >
          {showAddSpecific ? 'Cancel' : '+ Add Specific Field'}
        </button>
      </div>

      {/* Add specific field form */}
      {showAddSpecific && (
        <form
          onSubmit={handleAddSpecific}
          className="animate-in"
          style={{
            background: 'var(--bg-surface-hover)',
            borderRadius: 'var(--radius-md)',
            padding: '0.85rem',
            marginBottom: '0.85rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
            gap: '0.5rem',
          }}
        >
          <input
            className="input"
            placeholder="Field Label *"
            value={specificForm.label}
            onChange={e => setSpecificForm({ ...specificForm, label: e.target.value })}
            required
          />
          <select
            className="input"
            value={specificForm.fieldType}
            onChange={e => setSpecificForm({ ...specificForm, fieldType: e.target.value as FieldType })}
          >
            {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map(t => (
              <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Placeholder (optional)"
            value={specificForm.placeholder}
            onChange={e => setSpecificForm({ ...specificForm, placeholder: e.target.value })}
          />
          {specificForm.fieldType === 'select' && (
            <input
              className="input"
              placeholder="Options (comma separated)"
              value={specificForm.optionsJson}
              onChange={e => setSpecificForm({ ...specificForm, optionsJson: e.target.value })}
              style={{ gridColumn: '1 / -1' }}
            />
          )}
          <button
            className="btn btn-primary"
            type="submit"
            disabled={savingSpecific}
            style={{ fontSize: '0.8rem', gridColumn: '1 / -1' }}
          >
            {savingSpecific ? 'Creating…' : 'Create & Add Field'}
          </button>
        </form>
      )}

      {/* Fields */}
      {definitions.length === 0 && !showAddSpecific ? (
        <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', background: 'var(--bg-surface-hover)', borderRadius: 'var(--radius-md)' }}>
          No custom fields defined.
          {role === 'doctor' && ' Use the Field Manager in Patient Directory to add global fields.'}
        </div>
      ) : (
        sectionKeys.map(sec => (
          <div key={sec || '__nosec'} style={{ marginBottom: '1rem' }}>
            {sec && (
              <p style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>
                {sec}
              </p>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.65rem' }}>
              {sections[sec].map(def => (
                <div key={def.id}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.3rem' }}>
                    {def.label}
                    {def.isRequired === 1 && <span style={{ color: 'var(--color-danger)', marginLeft: 2 }}>*</span>}
                    {def.patientId && (
                      <span style={{ marginLeft: '0.4rem', background: 'var(--color-warning)18', color: 'var(--color-warning)', borderRadius: 'var(--radius-full)', padding: '0.05rem 0.4rem', fontSize: '0.65rem' }}>
                        specific
                      </span>
                    )}
                  </label>
                  {renderInput(def)}
                  {def.helpText && (
                    <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.2rem', marginBottom: 0 }}>
                      {def.helpText}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

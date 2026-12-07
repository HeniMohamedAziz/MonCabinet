import { useState, useEffect } from 'react';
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
};

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: '📝 Text',
  number: '🔢 Number',
  textarea: '📄 Long Text',
  select: '📋 Select',
  date: '📅 Date',
  boolean: '☑️ Yes / No',
};

const defaultForm = {
  label: '',
  fieldType: 'text' as FieldType,
  placeholder: '',
  helpText: '',
  section: '',
  optionsJson: '',
  isRequired: false,
};

interface FieldManagerPanelProps {
  onClose: () => void;
}

export default function FieldManagerPanel({ onClose }: FieldManagerPanelProps) {
  const [definitions, setDefinitions] = useState<FieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadDefs();
  }, []);

  const loadDefs = async () => {
    setLoading(true);
    try {
      const defs = await networkService.invoke('fields:getDefinitions');
      setDefinitions(defs);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.label) return;
    setSaving(true);
    try {
      await networkService.invoke('fields:createDefinition', {
        label: form.label,
        fieldType: form.fieldType,
        placeholder: form.placeholder || null,
        helpText: form.helpText || null,
        section: form.section || null,
        optionsJson: form.fieldType === 'select' && form.optionsJson
          ? JSON.stringify(form.optionsJson.split(',').map(s => s.trim()).filter(Boolean))
          : null,
        isRequired: form.isRequired,
        sortOrder: definitions.length,
      });
      setForm(defaultForm);
      setShowForm(false);
      await loadDefs();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await networkService.invoke('fields:deleteDefinition', id);
    await loadDefs();
  };

  return (
    <div className="glass-panel animate-in" style={{ marginBottom: '1.5rem', border: '1px solid var(--color-secondary)30' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1rem' }}>⚙️ Global Field Manager</h3>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Fields defined here appear for every patient.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            className="btn btn-primary"
            style={{ fontSize: '0.8rem', padding: '0.4rem 0.85rem' }}
            onClick={() => setShowForm(v => !v)}
          >
            {showForm ? 'Cancel' : '+ Add Global Field'}
          </button>
          <button
            className="btn btn-glass"
            style={{ fontSize: '0.8rem', padding: '0.4rem 0.85rem' }}
            onClick={onClose}
          >
            ✕ Close
          </button>
        </div>
      </div>

      {/* Add form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="animate-in"
          style={{
            background: 'var(--bg-surface-hover)',
            borderRadius: 'var(--radius-md)',
            padding: '1rem',
            marginBottom: '1rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: '0.65rem',
          }}
        >
          <input
            className="input"
            placeholder="Field Label *"
            value={form.label}
            onChange={e => setForm({ ...form, label: e.target.value })}
            required
          />
          <select
            className="input"
            value={form.fieldType}
            onChange={e => setForm({ ...form, fieldType: e.target.value as FieldType })}
          >
            {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map(t => (
              <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Section (optional)"
            value={form.section}
            onChange={e => setForm({ ...form, section: e.target.value })}
          />
          <input
            className="input"
            placeholder="Placeholder text"
            value={form.placeholder}
            onChange={e => setForm({ ...form, placeholder: e.target.value })}
          />
          {form.fieldType === 'select' && (
            <input
              className="input"
              placeholder="Options (comma separated)"
              value={form.optionsJson}
              onChange={e => setForm({ ...form, optionsJson: e.target.value })}
              style={{ gridColumn: '1 / -1' }}
            />
          )}
          <input
            className="input"
            placeholder="Help text (optional)"
            value={form.helpText}
            onChange={e => setForm({ ...form, helpText: e.target.value })}
            style={{ gridColumn: form.fieldType === 'select' ? '1 / -1' : undefined }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', gridColumn: '1 / -1' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.isRequired}
                onChange={e => setForm({ ...form, isRequired: e.target.checked })}
                style={{ accentColor: 'var(--color-primary)', width: 15, height: 15 }}
              />
              Required field
            </label>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={saving}
              style={{ marginLeft: 'auto', fontSize: '0.82rem' }}
            >
              {saving ? 'Saving…' : 'Create Field'}
            </button>
          </div>
        </form>
      )}

      {/* Definitions list */}
      {loading ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', textAlign: 'center', padding: '1rem 0' }}>Loading…</p>
      ) : definitions.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.4rem' }}>🗂️</div>
          <p style={{ margin: 0, fontSize: '0.875rem' }}>No global fields yet. Add one above.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {definitions.map(def => (
            <div
              key={def.id}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.6rem 0.85rem',
                background: 'var(--bg-surface)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
              }}
            >
              <span style={{
                background: 'var(--color-secondary)18',
                color: 'var(--color-secondary)',
                borderRadius: 'var(--radius-sm)',
                padding: '0.1rem 0.5rem',
                fontSize: '0.7rem',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}>
                {FIELD_TYPE_LABELS[def.fieldType as FieldType] ?? def.fieldType}
              </span>

              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{def.label}</span>
                {def.section && (
                  <span style={{ marginLeft: '0.5rem', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    §&nbsp;{def.section}
                  </span>
                )}
                {def.isRequired === 1 && (
                  <span style={{ marginLeft: '0.4rem', color: 'var(--color-danger)', fontSize: '0.78rem' }}>*</span>
                )}
                {def.helpText && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {def.helpText}
                  </div>
                )}
              </div>

              <button
                className="btn btn-glass"
                title="Remove field"
                style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem', color: 'var(--color-danger)', borderColor: 'var(--color-danger)40' }}
                onClick={() => handleDelete(def.id)}
              >
                🗑
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

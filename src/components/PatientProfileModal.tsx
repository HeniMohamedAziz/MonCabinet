import { useState, useEffect, useRef } from 'react';
import { networkService } from '../services/NetworkService';
import CustomFieldsSection from './CustomFieldsSection';
import PatientAttachments from './PatientAttachments';
import { useTranslation } from '../i18n/context';

type Patient = {
  id: string; nationalId?: string; firstName: string; lastName: string;
  dob?: number; phone?: string; gender?: string; bloodType?: string;
  allergies?: string; chronicConditions?: string; address?: string;
  createdAt: number; updatedAt?: number; updatedBy?: string | null; flag?: string | null;
};
type Visit = {
  id: string; patientId: string; doctorId: string; visitDate: number;
  chiefComplaint?: string; clinicalNotes?: string; diagnosis?: string;
  paymentStatus: string; totalAmount: number; amountPaid: number;
};
type Prescription = {
  id: string; visitId: string; medicationName: string; dosage: string;
  duration: string; instructions?: string;
};

interface PatientProfileModalProps {
  patient: Patient;
  onClose: () => void;
  role: 'doctor' | 'secretary';
}

export default function PatientProfileModal({ patient: initialPatient, onClose, role }: PatientProfileModalProps) {
  const [patient, setPatient] = useState(initialPatient);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [prescriptions, setPrescriptions] = useState<Record<string, Prescription[]>>({});
  const [expandedVisit, setExpandedVisit] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNewVisitForm, setShowNewVisitForm] = useState(false);
  const [newVisit, setNewVisit] = useState({
    chiefComplaint: '', clinicalNotes: '', diagnosis: '',
    totalAmount: '', doctorId: 'doctor-1'
  });
  const [newRx, setNewRx] = useState({ medicationName: '', dosage: '', duration: '', instructions: '' });
  const [activeVisitForRx, setActiveVisitForRx] = useState<string | null>(null);
  const { t } = useTranslation();

  // Flag state
  const [showFlagInput, setShowFlagInput] = useState(false);
  const [flagText, setFlagText] = useState(patient.flag ?? '');
  const [savingFlag, setSavingFlag] = useState(false);
  const flagInputRef = useRef<HTMLInputElement>(null);

  // Delete state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Print state
  const [printing, setPrinting] = useState(false);

  useEffect(() => { loadVisits(); }, [patient.id]);

  useEffect(() => {
    if (showFlagInput) setTimeout(() => flagInputRef.current?.focus(), 50);
  }, [showFlagInput]);

  const loadVisits = async () => {
    setLoading(true);
    try {
      const data: Visit[] = await networkService.invoke('visits:getByPatient', patient.id);
      const sorted = data.sort((a, b) => b.visitDate - a.visitDate);
      setVisits(sorted);
      if (sorted.length > 0) setExpandedVisit(sorted[0].id);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadPrescriptions = async (visitId: string) => {
    if (prescriptions[visitId]) return;
    const rxs: Prescription[] = await networkService.invoke('prescriptions:getByVisit', visitId);
    setPrescriptions(prev => ({ ...prev, [visitId]: rxs }));
  };

  const handleToggleVisit = (visitId: string) => {
    if (expandedVisit === visitId) { setExpandedVisit(null); }
    else { setExpandedVisit(visitId); loadPrescriptions(visitId); }
  };

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    const visit = await networkService.invoke('visits:create', {
      patientId: patient.id, doctorId: newVisit.doctorId,
      chiefComplaint: newVisit.chiefComplaint, clinicalNotes: newVisit.clinicalNotes,
      diagnosis: newVisit.diagnosis, totalAmount: parseFloat(newVisit.totalAmount) || 0,
    });
    setNewVisit({ chiefComplaint: '', clinicalNotes: '', diagnosis: '', totalAmount: '', doctorId: 'doctor-1' });
    setShowNewVisitForm(false);
    await loadVisits();
    setExpandedVisit(visit.id);
  };

  const handleAddPrescription = async (visitId: string) => {
    if (!newRx.medicationName || !newRx.dosage) return;
    await networkService.invoke('prescriptions:create', { ...newRx, visitId });
    setNewRx({ medicationName: '', dosage: '', duration: '', instructions: '' });
    setActiveVisitForRx(null);
    setPrescriptions(prev => ({ ...prev, [visitId]: [] }));
    const rxs: Prescription[] = await networkService.invoke('prescriptions:getByVisit', visitId);
    setPrescriptions(prev => ({ ...prev, [visitId]: rxs }));
  };

  // Flag handlers
  const handleSaveFlag = async () => {
    const trimmed = flagText.trim();
    // Validate 1-4 words
    const words = trimmed.split(/\s+/).filter(Boolean);
    if (trimmed && (words.length < 1 || words.length > 4)) {
      alert('Flag must be 1 to 4 words (e.g. "Needs follow up")');
      return;
    }
    setSavingFlag(true);
    try {
      const updated = await networkService.invoke('patients:setFlag', { id: patient.id, flag: trimmed || null });
      if (updated) {
        setPatient(p => ({ ...p, flag: updated.flag ?? null }));
        setShowFlagInput(false);
      } else {
        alert("Failed to save flag. Please restart the app.");
      }
    } catch (e) {
      console.error(e);
      alert("Failed to save flag. Please restart the app.");
    }
    finally { setSavingFlag(false); }
  };

  const handleClearFlag = async () => {
    setSavingFlag(true);
    try {
      await networkService.invoke('patients:setFlag', { id: patient.id, flag: null });
      setPatient(p => ({ ...p, flag: null }));
      setFlagText('');
      setShowFlagInput(false);
    } catch (e) { console.error(e); }
    finally { setSavingFlag(false); }
  };

  // Delete handler
  const handleDelete = async () => {
    setDeleting(true);
    try {
      await networkService.invoke('patients:delete', patient.id);
      onClose();
    } catch (e) {
      console.error(e);
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  // Print handler
  const handlePrintCard = async () => {
    setPrinting(true);
    try {
      // Fetch custom fields for a complete card
      const [defs, vals] = await Promise.all([
        networkService.invoke('fields:getDefinitions', patient.id),
        networkService.invoke('fields:getValues', patient.id),
      ]);
      const valMap: Record<string, string> = {};
      vals.forEach((v: any) => valMap[v.fieldDefinitionId] = v.valueText ?? '');
      
      const customFieldsHtml = defs.length > 0 ? `
        <div class="section">
          <div class="section-title">${t('nav.customFields')}</div>
          <div class="grid">
            ${defs.map((d: any) => `
              <div class="field">
                <div class="label">${d.label}</div>
                <div class="value">${valMap[d.id] || '—'}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

      // Build Consultation History HTML
      let visitsHtml = '';
      if (visits.length > 0) {
        let visitsContent = '';
        for (const v of visits) {
          const rxs: any[] = await networkService.invoke('prescriptions:getByVisit', v.id);
          const rxHtml = rxs.length > 0 ? `
            <div style="margin-top: 8px;">
              <strong style="color: #64748b; font-size: 12px; text-transform: uppercase;">${t('consultation.prescriptions')}:</strong>
              <ul style="margin: 4px 0 0 0; padding-left: 20px; font-size: 13px; color: #334155;">
                ${rxs.map(rx => `<li><strong>${rx.medicationName}</strong> — ${rx.dosage} × ${rx.duration} <span style="color: #64748b;">${rx.instructions ? `(${rx.instructions})` : ''}</span></li>`).join('')}
              </ul>
            </div>
          ` : '';

          visitsContent += `
            <div style="border-left: 3px solid #cbd5e1; padding-left: 15px; margin-bottom: 20px; page-break-inside: avoid;">
              <div style="font-weight: 700; color: #0f172a; margin-bottom: 8px; display: flex; justify-content: space-between; border-bottom: 1px dashed #e2e8f0; padding-bottom: 4px;">
                <span>🗓️ ${new Date(v.visitDate).toLocaleDateString()}</span>
                ${v.totalAmount > 0 ? `<span style="font-weight: normal; color: #64748b; font-size: 12px;">${t('consultation.fee')}: ${v.totalAmount} DT</span>` : ''}
              </div>
              ${v.chiefComplaint ? `<div style="font-size: 13px; margin-bottom: 4px; color: #334155;"><strong>${t('consultation.complaint')}:</strong> ${v.chiefComplaint}</div>` : ''}
              ${v.clinicalNotes ? `<div style="font-size: 13px; margin-bottom: 4px; color: #334155;"><strong>${t('consultation.notes')}:</strong> ${v.clinicalNotes}</div>` : ''}
              ${v.diagnosis ? `<div style="font-size: 13px; margin-bottom: 4px;"><strong>${t('consultation.diagnosis')}:</strong> <span style="color: #3b82f6; font-weight: 600;">${v.diagnosis}</span></div>` : ''}
              ${rxHtml}
            </div>
          `;
        }
        
        visitsHtml = `
          <div class="section">
            <div class="section-title">${t('patients.consultations')} (${visits.length})</div>
            ${visitsContent}
          </div>
        `;
      }

      const htmlTemplate = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
            body { font-family: 'Inter', sans-serif; color: #1e293b; padding: 40px; margin: 0; background: #fff; }
            .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px; }
            .clinic-info h1 { margin: 0 0 5px 0; color: #3b82f6; font-size: 24px; font-weight: 700; }
            .clinic-info p { margin: 0; color: #64748b; font-size: 14px; }
            .doc-type { text-align: right; }
            .doc-type h2 { margin: 0; color: #0f172a; font-size: 28px; text-transform: uppercase; letter-spacing: 1px; }
            .doc-type p { margin: 5px 0 0 0; color: #64748b; font-size: 14px; }
            
            .section { margin-bottom: 30px; }
            .section-title { font-size: 14px; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; color: #3b82f6; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 15px; }
            
            .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px 30px; }
            .field { display: flex; flex-direction: column; }
            .label { font-size: 12px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px; }
            .value { font-size: 15px; color: #0f172a; font-weight: 500; border-bottom: 1px dashed #cbd5e1; padding-bottom: 4px; min-height: 20px; }
            
            .badge { display: inline-block; padding: 4px 10px; border-radius: 4px; font-size: 12px; font-weight: 600; margin-top: 5px; }
            .badge-danger { background: #fee2e2; color: #ef4444; border: 1px solid #fca5a5; }
            .badge-warning { background: #fef3c7; color: #f59e0b; border: 1px solid #fcd34d; }
            
            .footer { position: fixed; bottom: 40px; left: 40px; right: 40px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px; }
          </style>
        </head>
        <body dir="${document.documentElement.dir}">
          <div class="header">
            <div class="clinic-info">
              <h1>MonCabinet</h1>
              <p>${t('auth.subtitle')}</p>
            </div>
            <div class="doc-type">
              <h2>${t('patients.printCard')}</h2>
            </div>
          </div>
          
          <div class="section">
            <div class="section-title">${t('patients.title')}</div>
            <div class="grid">
              <div class="field">
                <div class="label">${t('patients.fields.name')}</div>
                <div class="value">${patient.firstName} ${patient.lastName}</div>
              </div>
              <div class="field">
                <div class="label">${t('patients.fields.id')}</div>
                <div class="value">${patient.nationalId || '—'}</div>
              </div>
              <div class="field">
                <div class="label">${t('patients.fields.dob')}</div>
                <div class="value">${patient.dob ? new Date(patient.dob).toLocaleDateString() : '—'}</div>
              </div>
              <div class="field">
                <div class="label">${t('patients.fields.gender')}</div>
                <div class="value">${patient.gender || '—'}</div>
              </div>
              <div class="field">
                <div class="label">${t('patients.fields.blood')}</div>
                <div class="value">${patient.bloodType || '—'}</div>
              </div>
              <div class="field">
                <div class="label">${t('patients.fields.phone')}</div>
                <div class="value">${patient.phone || '—'}</div>
              </div>
              <div class="field" style="grid-column: 1 / -1;">
                <div class="label">${t('patients.fields.address')}</div>
                <div class="value">${patient.address || '—'}</div>
              </div>
            </div>
          </div>
          
          <div class="section">
            <div class="section-title">ℹ️</div>
            <div class="grid">
              <div class="field" style="grid-column: 1 / -1;">
                <div class="label">${t('patients.fields.allergies')}</div>
                <div class="value">
                  ${patient.allergies ? `<span class="badge badge-danger">⚠ ${patient.allergies}</span>` : '—'}
                </div>
              </div>
              <div class="field" style="grid-column: 1 / -1;">
                <div class="label">${t('patients.fields.chronic')}</div>
                <div class="value">
                  ${patient.chronicConditions ? `<span class="badge badge-warning">🩺 ${patient.chronicConditions}</span>` : '—'}
                </div>
              </div>
            </div>
          </div>
          
          ${customFieldsHtml}
          
          ${visitsHtml}
          
          <div class="footer">
            Patient File - ${patient.firstName} ${patient.lastName} (${patient.id.split('-')[0]})
          </div>
        </body>
        </html>
      `;

      const filename = `PatientCard_${patient.firstName}_${patient.lastName}.pdf`;
      const path = await networkService.invoke('pdf:generate', { htmlData: htmlTemplate, filename, rawHtml: true });
      await networkService.invoke('attachments:open', path);
    } catch (e) {
      console.error('Failed to print card:', e);
      alert('Failed to generate PDF. Make sure nothing is blocking the file system.');
    } finally {
      setPrinting(false);
    }
  };

  const paymentBadge = (status: string) => {
    const map: Record<string, { color: string; label: string }> = {
      paid: { color: 'var(--color-success)', label: 'Paid' },
      partial: { color: 'var(--color-warning)', label: 'Partial' },
      unpaid: { color: 'var(--color-danger)', label: 'Unpaid' },
    };
    const s = map[status] ?? map.unpaid;
    return (
      <span style={{ background: s.color + '20', color: s.color, borderRadius: 'var(--radius-full)', padding: '0.2rem 0.7rem', fontSize: '0.75rem', fontWeight: 600 }}>
        {s.label}
      </span>
    );
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        width: '100%', maxWidth: '900px', maxHeight: '90vh',
        background: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)',
        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>

        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
          background: 'linear-gradient(135deg, var(--color-primary)10, var(--bg-surface))',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1, minWidth: 0 }}>
            <div style={{
              width: 52, height: 52, borderRadius: '50%', flexShrink: 0,
              background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.25rem', fontWeight: 700, color: '#fff',
            }}>
              {patient.firstName[0]}{patient.lastName[0]}
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{patient.firstName} {patient.lastName}</h2>
              <p style={{ margin: '0.15rem 0 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                {patient.phone ?? 'No phone'}{patient.gender ? ` · ${patient.gender}` : ''}{patient.bloodType ? ` · 🩸 ${patient.bloodType}` : ''}
              </p>
              {/* Flag display */}
              {patient.flag && (
                <span style={{
                  marginTop: '0.3rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                  background: 'linear-gradient(135deg, #f59e0b20, #ef444420)',
                  color: '#f59e0b', border: '1px solid #f59e0b50',
                  borderRadius: 'var(--radius-full)', padding: '0.15rem 0.65rem',
                  fontSize: '0.75rem', fontWeight: 700,
                }}>
                  🚩 {patient.flag}
                </span>
              )}
            </div>
          </div>

          {/* Header action buttons */}
          <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {/* Print button */}
            <button
              className="btn btn-glass"
              style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
              onClick={handlePrintCard}
              disabled={printing}
            >
              🖨️ {printing ? t('common.loading') : t('patients.printCard')}
            </button>
            {/* Flag button (doctor only) */}
            {role === 'doctor' && (
              <button
                className="btn btn-glass"
                style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', color: patient.flag ? '#f59e0b' : 'var(--text-muted)' }}
                onClick={() => { setShowFlagInput(v => !v); setFlagText(patient.flag ?? ''); }}
              >
                🚩 {patient.flag ? `${t('common.edit')} ${t('patients.flag')}` : t('patients.flag')}
              </button>
            )}
            {/* Delete button (doctor only) */}
            {role === 'doctor' && (
              <button
                className="btn btn-glass"
                style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem', color: 'var(--color-danger)', borderColor: 'var(--color-danger)40' }}
                onClick={() => setShowDeleteConfirm(true)}
              >
                🗑 {t('common.delete')}
              </button>
            )}
            <button className="btn btn-glass" onClick={onClose} style={{ fontSize: '1rem', padding: '0.25rem 0.65rem' }}>✕</button>
          </div>
        </div>

        {/* Flag input bar (Doctor only) */}
        {showFlagInput && role === 'doctor' && (
          <div className="animate-in" style={{
            padding: '0.75rem 1.5rem', borderBottom: '1px solid var(--border-color)',
            background: '#f59e0b08', display: 'flex', gap: '0.75rem', alignItems: 'center',
          }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>🚩 Flag (2–4 words):</span>
            <input
              ref={flagInputRef}
              className="input"
              placeholder="e.g. Needs follow up"
              value={flagText}
              onChange={e => setFlagText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSaveFlag()}
              style={{ flex: 1 }}
            />
            <button className="btn btn-primary" style={{ fontSize: '0.78rem' }} onClick={handleSaveFlag} disabled={savingFlag}>
              {savingFlag ? '…' : 'Save'}
            </button>
            {patient.flag && (
              <button className="btn btn-glass" style={{ fontSize: '0.78rem', color: 'var(--color-danger)' }} onClick={handleClearFlag} disabled={savingFlag}>
                Clear
              </button>
            )}
            <button className="btn btn-glass" style={{ fontSize: '0.78rem' }} onClick={() => setShowFlagInput(false)}>Cancel</button>
          </div>
        )}

        {/* Delete confirm bar */}
        {showDeleteConfirm && role === 'doctor' && (
          <div className="animate-in" style={{
            padding: '0.75rem 1.5rem', borderBottom: '1px solid var(--border-color)',
            background: 'var(--color-danger)08', display: 'flex', gap: '0.75rem', alignItems: 'center',
          }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-danger)' }}>
              ⚠️ Permanently delete {patient.firstName} {patient.lastName} and all their data?
            </span>
            <button
              className="btn"
              style={{ background: 'var(--color-danger)', color: '#fff', fontSize: '0.8rem', marginLeft: 'auto' }}
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? 'Deleting…' : 'Yes, Delete'}
            </button>
            <button className="btn btn-glass" style={{ fontSize: '0.8rem' }} onClick={() => setShowDeleteConfirm(false)}>Cancel</button>
          </div>
        )}

        {/* Allergy/condition chips */}
        {(patient.allergies || patient.chronicConditions) && (
          <div style={{ padding: '0.65rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {patient.allergies && (
              <span style={{ background: '#ef444420', color: 'var(--color-danger)', borderRadius: 'var(--radius-full)', padding: '0.2rem 0.75rem', fontSize: '0.8rem' }}>
                ⚠ Allergies: {patient.allergies}
              </span>
            )}
            {patient.chronicConditions && (
              <span style={{ background: '#f59e0b20', color: 'var(--color-warning)', borderRadius: 'var(--radius-full)', padding: '0.2rem 0.75rem', fontSize: '0.8rem' }}>
                🩺 {patient.chronicConditions}
              </span>
            )}
          </div>
        )}

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>

          {/* Attachments */}
          <PatientAttachments patientId={patient.id} role={role} />

          <div style={{ margin: '1.25rem 0 1rem', borderTop: '1px solid var(--border-color)' }} />

          {/* Custom Fields */}
          <CustomFieldsSection patientId={patient.id} role={role} />

          <div style={{ margin: '1.5rem 0 1rem', borderTop: '1px solid var(--border-color)' }} />

          {/* Visit History Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ margin: 0 }}>{t('patients.consultations')} ({visits.length})</h3>
            {role === 'doctor' && (
              <button className="btn btn-primary" onClick={() => setShowNewVisitForm(v => !v)}>
                {showNewVisitForm ? t('common.cancel') : `+ ${t('patients.newConsultation')}`}
              </button>
            )}
          </div>

          {/* New Visit Form */}
          {showNewVisitForm && role === 'doctor' && (
            <div className="glass-panel animate-in" style={{ marginBottom: '1.5rem' }}>
              <h4 style={{ marginBottom: '1rem' }}>New Consultation</h4>
              <form onSubmit={handleCreateVisit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <input className="input" placeholder="Chief Complaint" value={newVisit.chiefComplaint}
                  onChange={e => setNewVisit({ ...newVisit, chiefComplaint: e.target.value })} required />
                <textarea className="input" placeholder="Clinical Notes" rows={3} style={{ resize: 'vertical' }}
                  value={newVisit.clinicalNotes}
                  onChange={e => setNewVisit({ ...newVisit, clinicalNotes: e.target.value })} />
                <textarea className="input" placeholder="Diagnosis" rows={2} style={{ resize: 'vertical' }}
                  value={newVisit.diagnosis}
                  onChange={e => setNewVisit({ ...newVisit, diagnosis: e.target.value })} />
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <input className="input" placeholder="Consultation Fee (DA)" type="number" style={{ maxWidth: 200 }}
                    value={newVisit.totalAmount}
                    onChange={e => setNewVisit({ ...newVisit, totalAmount: e.target.value })} />
                  <button className="btn btn-primary" type="submit">Save Consultation</button>
                </div>
              </form>
            </div>
          )}

          {/* Visits list */}
          {loading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading history…</p>
          ) : visits.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🗂️</div>
              <p>No consultations recorded yet.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {visits.map(v => (
                <div key={v.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                  <div onClick={() => handleToggleVisit(v.id)}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', cursor: 'pointer', background: expandedVisit === v.id ? 'var(--bg-surface-hover)' : 'transparent', transition: 'background 0.15s' }}>
                    <div>
                      <strong>{new Date(v.visitDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                      {v.chiefComplaint && <span style={{ marginLeft: '0.75rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>{v.chiefComplaint}</span>}
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      {paymentBadge(v.paymentStatus)}
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{v.totalAmount > 0 ? `${v.totalAmount} DA` : ''}</span>
                      <span style={{ color: 'var(--text-muted)' }}>{expandedVisit === v.id ? '▲' : '▼'}</span>
                    </div>
                  </div>

                  {expandedVisit === v.id && (
                    <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}>
                      {v.clinicalNotes && (
                        <div style={{ marginBottom: '0.75rem' }}>
                          <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Clinical Notes</p>
                          <p style={{ margin: 0 }}>{v.clinicalNotes}</p>
                        </div>
                      )}
                      {v.diagnosis && (
                        <div style={{ marginBottom: '0.75rem' }}>
                          <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Diagnosis</p>
                          <p style={{ margin: 0, color: 'var(--color-primary)', fontWeight: 500 }}>{v.diagnosis}</p>
                        </div>
                      )}

                      {/* Prescriptions */}
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Prescriptions</p>
                          {role === 'doctor' && (
                            <button className="btn btn-glass" style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}
                              onClick={() => setActiveVisitForRx(activeVisitForRx === v.id ? null : v.id)}>
                              + Add Rx
                            </button>
                          )}
                        </div>

                        {activeVisitForRx === v.id && (
                          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                            <input className="input" placeholder="Medication" style={{ flex: '1 1 140px' }} value={newRx.medicationName}
                              onChange={e => setNewRx({ ...newRx, medicationName: e.target.value })} />
                            <input className="input" placeholder="Dosage (e.g. 500mg)" style={{ flex: '1 1 120px' }} value={newRx.dosage}
                              onChange={e => setNewRx({ ...newRx, dosage: e.target.value })} />
                            <input className="input" placeholder="Duration (e.g. 7 days)" style={{ flex: '1 1 120px' }} value={newRx.duration}
                              onChange={e => setNewRx({ ...newRx, duration: e.target.value })} />
                            <button className="btn btn-primary" style={{ fontSize: '0.8rem' }} onClick={() => handleAddPrescription(v.id)}>Save</button>
                          </div>
                        )}

                        {(prescriptions[v.id] ?? []).length === 0 ? (
                          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>No prescriptions.</p>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                            {(prescriptions[v.id] ?? []).map(rx => (
                              <div key={rx.id} style={{ background: '#3b82f610', borderRadius: 'var(--radius-sm)', padding: '0.5rem 0.75rem', fontSize: '0.875rem' }}>
                                💊 <strong>{rx.medicationName}</strong> — {rx.dosage} × {rx.duration}
                                {rx.instructions && <span style={{ color: 'var(--text-muted)' }}> ({rx.instructions})</span>}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';

type Prescription = {
  medicationName: string;
  dosage: string;
  duration: string;
  instructions?: string;
};

interface ConsultationFormProps {
  patient: { id: string; firstName: string; lastName: string };
  onClose: () => void;
  onSubmit: (data: {
    chiefComplaint: string;
    clinicalNotes: string;
    diagnosis: string;
    totalAmount: number;
    prescriptions: Prescription[];
  }) => Promise<void>;
}

export default function ConsultationForm({ patient, onClose, onSubmit }: ConsultationFormProps) {
  const [loading, setLoading] = useState(false);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [totalAmount, setTotalAmount] = useState('60'); // Default 60 DT
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [newRx, setNewRx] = useState<Prescription>({ medicationName: '', dosage: '', duration: '', instructions: '' });

  const handleAddRx = () => {
    if (!newRx.medicationName || !newRx.dosage) return;
    setPrescriptions([...prescriptions, newRx]);
    setNewRx({ medicationName: '', dosage: '', duration: '', instructions: '' });
  };

  const handleRemoveRx = (index: number) => {
    setPrescriptions(prescriptions.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit({
        chiefComplaint,
        clinicalNotes,
        diagnosis,
        totalAmount: parseFloat(totalAmount) || 0,
        prescriptions,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 2000,
      background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        width: '100%', maxWidth: '640px', maxHeight: '90vh',
        background: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)',
        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0 }}>Finalize Consultation</h3>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Patient: <strong>{patient.firstName} {patient.lastName}</strong>
            </p>
          </div>
          <button className="btn btn-glass" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Chief Complaint</label>
            <input className="input" placeholder="e.g. Fever, persistent cough..." value={chiefComplaint} onChange={e => setChiefComplaint(e.target.value)} required />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Clinical Notes</label>
            <textarea className="input" placeholder="Observations, vital signs..." rows={3} value={clinicalNotes} onChange={e => setClinicalNotes(e.target.value)} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Diagnosis</label>
            <input className="input" placeholder="e.g. Acute bronchitis" value={diagnosis} onChange={e => setDiagnosis(e.target.value)} />
          </div>

          <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.75rem', textTransform: 'uppercase' }}>Prescriptions</label>
            
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
              <input className="input" style={{ flex: '1 1 120px' }} placeholder="Medication" value={newRx.medicationName} onChange={e => setNewRx({...newRx, medicationName: e.target.value})} />
              <input className="input" style={{ flex: '1 1 80px' }} placeholder="Dosage" value={newRx.dosage} onChange={e => setNewRx({...newRx, dosage: e.target.value})} />
              <input className="input" style={{ flex: '1 1 80px' }} placeholder="Duration" value={newRx.duration} onChange={e => setNewRx({...newRx, duration: e.target.value})} />
              <button type="button" className="btn btn-glass" onClick={handleAddRx}>Add</button>
            </div>

            {prescriptions.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {prescriptions.map((rx, i) => (
                  <div key={i} style={{ padding: '0.5rem 0.75rem', background: 'var(--bg-surface-hover)', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>💊 <strong>{rx.medicationName}</strong> ({rx.dosage} · {rx.duration})</span>
                    <button type="button" onClick={() => handleRemoveRx(i)} style={{ border: 'none', background: 'none', color: 'var(--color-danger)', cursor: 'pointer' }}>✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ background: 'var(--color-primary)10', padding: '1rem', borderRadius: 'var(--radius-md)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-primary)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Consultation Fee (DT)</label>
              <input className="input" type="number" style={{ maxWidth: '120px', fontWeight: 700, fontSize: '1.2rem' }} value={totalAmount} onChange={e => setTotalAmount(e.target.value)} required />
            </div>
            <div style={{ textAlign: 'right' }}>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: '0.75rem 2rem' }}>
                {loading ? 'Saving...' : 'Complete & Close Visit'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

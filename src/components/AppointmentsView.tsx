import { useState, useEffect } from 'react';
import { networkService } from '../services/NetworkService';
import { useTranslation } from '../i18n/context';

type Appointment = {
  id: string; patientId: string; scheduledDate: number; reason?: string; doctorNotes?: string;
};
type Patient = { id: string; firstName: string; lastName: string; phone?: string; };

export default function AppointmentsView() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Record<string, Patient>>({});
  const [allPatients, setAllPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const { t } = useTranslation();
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [form, setForm] = useState({ scheduledDate: '', reason: '', doctorNotes: '' });
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming');

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [appts, ps]: [Appointment[], Patient[]] = await Promise.all([
        networkService.invoke('appointments:getAll'),
        networkService.invoke('patients:getAll'),
      ]);
      const pm: Record<string, Patient> = {};
      ps.forEach(p => pm[p.id] = p);
      setPatients(pm);
      setAllPatients(ps);
      setAppointments(appts.sort((a, b) => a.scheduledDate - b.scheduledDate));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !form.scheduledDate) return;
    await networkService.invoke('appointments:create', {
      patientId: selectedPatient.id,
      scheduledDate: form.scheduledDate,
      reason: form.reason,
      doctorNotes: form.doctorNotes,
    });
    setShowForm(false);
    setSelectedPatient(null);
    setPatientSearch('');
    setForm({ scheduledDate: '', reason: '', doctorNotes: '' });
    loadAll();
  };

  const handleDelete = async (id: string) => {
    await networkService.invoke('appointments:delete', id);
    loadAll();
  };


  const now = Date.now();
  const upcoming = appointments.filter(a => a.scheduledDate >= now);
  const past = appointments.filter(a => a.scheduledDate < now);
  const displayList = view === 'upcoming' ? upcoming : past;

  const filteredPatients = allPatients.filter(p =>
    `${p.firstName} ${p.lastName}`.toLowerCase().includes(patientSearch.toLowerCase())
  );

  const formatDate = (ts: number) => new Date(ts).toLocaleString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  const daysUntil = (ts: number) => {
    const d = Math.ceil((ts - now) / 86400000);
    if (d === 0) return 'Today';
    if (d === 1) return 'Tomorrow';
    if (d < 0) return `${Math.abs(d)}d ago`;
    return `In ${d} days`;
  };

  return (
    <div>
      <div className="top-header">
        <h1>{t('appointments.title')}</h1>
        <button className="btn btn-primary" onClick={() => setShowForm(v => !v)}>
          {showForm ? t('common.cancel') : `+ ${t('appointments.add')}`}
        </button>
      </div>

      {/* New Appointment Form */}
      {showForm && (
        <div className="glass-panel animate-in" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>{t('appointments.add')}</h3>
          <form onSubmit={handleCreate}>
            {/* Patient search */}
            {!selectedPatient ? (
              <div style={{ marginBottom: '0.75rem' }}>
                <input className="input" placeholder={`🔍  ${t('patients.searchRow')}`} value={patientSearch}
                  onChange={e => setPatientSearch(e.target.value)} style={{ marginBottom: '0.5rem' }} />
                {patientSearch && (
                  <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden', maxHeight: 200, overflowY: 'auto' }}>
                    {filteredPatients.map(p => (
                      <div key={p.id} onClick={() => { setSelectedPatient(p); setPatientSearch(''); }}
                        style={{ padding: '0.6rem 1rem', cursor: 'pointer', borderBottom: '1px solid var(--border-color)', transition: 'background 0.12s' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-surface-hover)'}
                        onMouseLeave={e => e.currentTarget.style.background = ''}>
                        <strong>{p.firstName} {p.lastName}</strong>
                        {p.phone && <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginLeft: '0.5rem' }}>{p.phone}</span>}
                      </div>
                    ))}
                    {filteredPatients.length === 0 && <p style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>No patients found.</p>}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem', padding: '0.6rem 0.9rem', background: '#3b82f615', borderRadius: 'var(--radius-md)', border: '1px solid #3b82f640' }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700 }}>
                  {selectedPatient.firstName[0]}{selectedPatient.lastName[0]}
                </div>
                <div style={{ flex: 1 }}><strong>{selectedPatient.firstName} {selectedPatient.lastName}</strong></div>
                <button type="button" className="btn btn-glass" style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }} onClick={() => setSelectedPatient(null)}>Change</button>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <input className="input" type="datetime-local" required value={form.scheduledDate}
                onChange={e => setForm({ ...form, scheduledDate: e.target.value })} />
              <input className="input" placeholder={t('appointments.reason')} value={form.reason}
                onChange={e => setForm({ ...form, reason: e.target.value })} />
            </div>
            <input className="input" placeholder={t('appointments.notes')} value={form.doctorNotes}
              onChange={e => setForm({ ...form, doctorNotes: e.target.value })} style={{ marginBottom: '0.75rem' }} />
            <button className="btn btn-primary" type="submit" disabled={!selectedPatient}>{t('common.save')}</button>
          </form>
        </div>
      )}

      {/* View Toggle */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <button className={view === 'upcoming' ? 'btn btn-primary' : 'btn btn-glass'}
          onClick={() => setView('upcoming')}>📅 {t('appointments.upcoming')} ({upcoming.length})</button>
        <button className={view === 'past' ? 'btn btn-primary' : 'btn btn-glass'}
          onClick={() => setView('past')}>🗂️ {t('appointments.past')} ({past.length})</button>
      </div>

      {loading ? (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>{t('common.loading')}</div>
      ) : displayList.length === 0 ? (
        <div className="glass-panel animate-in" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>{view === 'upcoming' ? '📆' : '📭'}</div>
          <p>{t('appointments.empty')}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {displayList.map(a => {
            const p = patients[a.patientId];
            const isPast = a.scheduledDate < now;
            const days = daysUntil(a.scheduledDate);
            return (
              <div key={a.id} className="glass-panel animate-in" style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem 1.25rem' }}>
                {/* Date block */}
                <div style={{ textAlign: 'center', minWidth: 60, padding: '0.5rem', background: isPast ? 'var(--bg-surface-hover)' : '#3b82f615', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: isPast ? 'var(--text-muted)' : 'var(--color-primary)', lineHeight: 1 }}>
                    {new Date(a.scheduledDate).getDate()}
                  </div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    {new Date(a.scheduledDate).toLocaleString('en', { month: 'short' })}
                  </div>
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                    <strong>{p ? `${p.firstName} ${p.lastName}` : 'Unknown patient'}</strong>
                    <span style={{
                      fontSize: '0.72rem', fontWeight: 600, padding: '0.1rem 0.5rem',
                      borderRadius: 'var(--radius-full)',
                      background: days === 'Today' ? '#f59e0b20' : isPast ? 'var(--bg-surface-hover)' : '#3b82f620',
                      color: days === 'Today' ? 'var(--color-warning)' : isPast ? 'var(--text-muted)' : 'var(--color-primary)',
                    }}>{days}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{formatDate(a.scheduledDate)}</div>
                  {a.reason && <div style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>📋 {a.reason}</div>}
                </div>

                <button className="btn btn-glass" style={{ color: 'var(--color-danger)', fontSize: '0.8rem' }}
                  onClick={() => handleDelete(a.id)}>Remove</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

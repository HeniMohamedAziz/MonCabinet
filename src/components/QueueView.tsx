import { useState, useEffect } from 'react';
import PatientProfileModal from './PatientProfileModal';
import ConsultationForm from './ConsultationForm';
import { networkService } from '../services/NetworkService';
import { useTranslation } from '../i18n/context';

type QueueEntry = {
  id: string; patientId: string; addedAt: number;
  status: 'waiting' | 'in_consultation' | 'done';
  priority: boolean; position: number;
};
type Patient = {
  id: string; firstName: string; lastName: string; phone?: string;
  gender?: string; chronicConditions?: string; createdAt: number;
  dob?: number; bloodType?: string; allergies?: string;
  nationalId?: string; address?: string;
};

export default function QueueView({ role }: { role: 'doctor' | 'secretary' }) {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [patients, setPatients] = useState<Record<string, Patient>>({});
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [allPatients, setAllPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [addPriority, setAddPriority] = useState(false);
  const [profilePatient, setProfilePatient] = useState<Patient | null>(null);
  const [closingEntry, setClosingEntry] = useState<QueueEntry | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    loadQueue();
    loadAllPatients();

    const handleQueueUpdate = (newQueue: QueueEntry[]) => setQueue(newQueue);
    networkService.on('queue:updated', handleQueueUpdate);
  }, []);

  const loadQueue = async () => {
    const q: QueueEntry[] = await networkService.invoke('queue:get');
    setQueue(q);
    // Load patients for IDs in queue
    const ids = [...new Set(q.map(e => e.patientId))];
    const newMap: Record<string, Patient> = {};
    await Promise.all(ids.map(async id => {
      const p: Patient = await networkService.invoke('patients:getById', id);
      if (p) newMap[id] = p;
    }));
    setPatients(prev => ({ ...prev, ...newMap }));
  };

  const loadAllPatients = async () => {
    const ps: Patient[] = await networkService.invoke('patients:getAll');
    setAllPatients(ps);
  };

  const handleAddToQueue = async (patientId: string) => {
    await networkService.invoke('queue:add', { patientId, priority: addPriority });
    setShowAddDialog(false);
    setSearch('');
    setAddPriority(false);
    loadQueue();
  };

  const startConsultation = async (id: string) => {
    await networkService.invoke('queue:updateStatus', { id, status: 'in_consultation' });
    loadQueue();
  };

  const handleFinalizeConsultation = async (data: any) => {
    if (!closingEntry) return;
    
    // 1. Create the visit (and prescriptions)
    await networkService.invoke('visits:create', {
      patientId: closingEntry.patientId,
      doctorId: 'doctor-1', // Default
      ...data
    });

    // 2. Mark queue entry as done
    await networkService.invoke('queue:updateStatus', { id: closingEntry.id, status: 'done' });
    
    setClosingEntry(null);
    loadQueue();
  };

  const removeFromQueue = async (id: string) => {
    await networkService.invoke('queue:updateStatus', { id, status: 'done' });
    loadQueue();
  };


  const waitingQueue = queue
    .filter(q => q.status === 'waiting')
    .sort((a, b) => {
      if (a.priority && !b.priority) return -1;
      if (!a.priority && b.priority) return 1;
      return a.position - b.position;
    });
  const inConsultation = queue.filter(q => q.status === 'in_consultation');

  const filteredSearch = allPatients.filter(p =>
    `${p.firstName} ${p.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
    (p.phone ?? '').includes(search)
  ).filter(p => !queue.some(q => q.patientId === p.id && q.status !== 'done'));

  const getInitials = (p: Patient) => `${p.firstName[0]}${p.lastName[0]}`;
  const elapsed = (ts: number) => {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  };

  return (
    <div>
      <div className="top-header">
        <h1>{role === 'doctor' ? t('queue.title') : t('queue.title')}</h1>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span className="btn btn-glass" style={{ cursor: 'default' }}>
            ⏳ {t('queue.statusWaiting')}: <strong style={{ marginInlineStart: '0.25rem' }}>{waitingQueue.length}</strong>
          </span>
          {role === 'secretary' && (
            <button className="btn btn-primary" onClick={() => setShowAddDialog(true)}>+ {t('queue.addPatient')}</button>
          )}
        </div>
      </div>

      {/* Add to Queue Dialog */}
      {showAddDialog && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.6)',
          backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
        }} onClick={() => setShowAddDialog(false)}>
          <div onClick={e => e.stopPropagation()} style={{
            width: '100%', maxWidth: 520, background: 'var(--bg-surface)',
            borderRadius: 'var(--radius-lg)', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)', overflow: 'hidden',
          }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>{t('queue.addPatient')}</h3>
              <button className="btn btn-glass" style={{ padding: '0.2rem 0.6rem' }} onClick={() => setShowAddDialog(false)}>✕</button>
            </div>
            <div style={{ padding: '1.25rem 1.5rem' }}>
              <input className="input" placeholder={`🔍  ${t('patients.searchRow')}`} autoFocus
                value={search} onChange={e => setSearch(e.target.value)} style={{ marginBottom: '0.75rem' }} />
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                <input type="checkbox" checked={addPriority} onChange={e => setAddPriority(e.target.checked)}
                  style={{ accentColor: 'var(--color-danger)', width: 16, height: 16 }} />
                <span style={{ color: addPriority ? 'var(--color-danger)' : 'var(--text-muted)' }}>{t('queue.priority')}</span>
              </label>
              <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {filteredSearch.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1rem' }}>No matching patients found.</p>
                ) : filteredSearch.map(p => (
                  <div key={p.id} onClick={() => handleAddToQueue(p.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', cursor: 'pointer', border: '1px solid var(--border-color)', transition: 'all 0.12s' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-surface-hover)'; e.currentTarget.style.borderColor = 'var(--color-primary)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.borderColor = 'var(--border-color)'; }}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: '0.85rem', flexShrink: 0 }}>
                      {getInitials(p)}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{p.firstName} {p.lastName}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.phone ?? 'No phone'}</div>
                    </div>
                    {addPriority && <span style={{ color: 'var(--color-danger)', fontWeight: 700 }}>🚨</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: role === 'doctor' ? '1fr 360px' : '1fr', gap: '1.5rem' }}>
        {/* Waiting Queue */}
        <div>
          <div className="glass-panel animate-in" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-surface-hover)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1rem' }}>⏳</span>
              <h3 style={{ margin: 0, fontSize: '0.95rem' }}>{t('queue.statusWaiting')} ({waitingQueue.length})</h3>
            </div>

            {waitingQueue.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>✅</div>
                <p>{t('queue.empty')}</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {waitingQueue.map((q, idx) => {
                  const p = patients[q.patientId];
                  return (
                    <div key={q.id} style={{
                      display: 'flex', alignItems: 'center', gap: '0.75rem',
                      padding: '0.85rem 1.25rem',
                      borderBottom: idx < waitingQueue.length - 1 ? '1px solid var(--border-color)' : 'none',
                      background: q.priority ? 'rgba(239,68,68,0.04)' : 'transparent',
                      borderInlineStart: q.priority ? '3px solid var(--color-danger)' : 'none',
                    }}>
                      <div style={{ width: 32, height: 32, borderRadius: '50%', background: q.priority ? 'var(--color-danger)' : 'var(--color-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.85rem', flexShrink: 0 }}>
                        {idx + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontWeight: 600 }}>{p ? `${p.firstName} ${p.lastName}` : `Patient #${q.patientId.slice(0, 6)}`}</span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {t('queue.statusWaiting')} {elapsed(q.addedAt)} {p?.phone && `· ${p.phone}`}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        {p && (
                          <button className="btn btn-glass" style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem' }}
                            onClick={() => setProfilePatient(p)}>👀</button>
                        )}
                        {role === 'doctor' && (
                          <button className="btn btn-primary" style={{ fontSize: '0.8rem', padding: '0.35rem 0.9rem' }}
                            onClick={() => startConsultation(q.id)}>{t('queue.startConsultation')} ▶</button>
                        )}
                        {role === 'secretary' && (
                          <button className="btn btn-glass" style={{ fontSize: '0.78rem', padding: '0.3rem 0.7rem', color: 'var(--color-danger)' }}
                            onClick={() => removeFromQueue(q.id)}>{t('common.delete')}</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* In Consultation panel (doctor only) */}
        {role === 'doctor' && (
          <div>
            <div className="glass-panel animate-in" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', background: 'var(--color-success)15', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>🩺</span>
                <h3 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-success)' }}>{t('queue.statusInConsultation')} ({inConsultation.length})</h3>
              </div>
              {inConsultation.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>{t('queue.empty')}</div>
              ) : (
                inConsultation.map(q => {
                  const p = patients[q.patientId];
                  return (
                    <div key={q.id} style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem' }}>
                        <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700 }}>
                          {p ? `${p.firstName[0]}${p.lastName[0]}` : '?'}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600 }}>{p ? `${p.firstName} ${p.lastName}` : 'Unknown'}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--color-success)' }}>● {t('queue.statusInConsultation')}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        {p && <button className="btn btn-glass" style={{ flex: 1, fontSize: '0.8rem' }} onClick={() => setProfilePatient(p)}>👀</button>}
                        <button className="btn btn-primary" style={{ flex: 1, fontSize: '0.8rem' }} onClick={() => setClosingEntry(q)}>{t('queue.finish')} ✓</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Done today */}
            {queue.filter(q => q.status === 'done').length > 0 && (
              <div className="glass-panel animate-in" style={{ marginTop: '1rem', padding: '1rem 1.25rem' }}>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  ✅ {queue.filter(q => q.status === 'done').length} {t('queue.statusDone')}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {profilePatient && (
        <PatientProfileModal patient={profilePatient} role={role} onClose={() => setProfilePatient(null)} />
      )}

      {closingEntry && patients[closingEntry.patientId] && (
        <ConsultationForm 
          patient={patients[closingEntry.patientId]} 
          onClose={() => setClosingEntry(null)} 
          onSubmit={handleFinalizeConsultation}
        />
      )}
    </div>
  );
}

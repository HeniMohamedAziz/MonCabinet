import { useState, useEffect } from 'react';
import { networkService } from '../services/NetworkService';
import { useTranslation } from '../i18n/context';

type Visit = {
  id: string; patientId: string; visitDate: number; chiefComplaint?: string;
  totalAmount: number; amountPaid: number; paymentStatus: string;
};
type Patient = { id: string; firstName: string; lastName: string; phone?: string; };

type PatientAccount = {
  patient: Patient;
  totalDebt: number;
  unpaidVisits: number;
};

export default function BillingView() {
  const [activeTab, setActiveTab] = useState<'individual' | 'accounts'>('individual');
  const [visits, setVisits] = useState<Visit[]>([]);
  const [patients, setPatients] = useState<Record<string, Patient>>({});
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | 'unpaid' | 'partial' | 'paid'>('all');
  const [showPayModal, setShowPayModal] = useState<Visit | null>(null);
  const [showAccountModal, setShowAccountModal] = useState<PatientAccount | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'card' | 'insurance'>('cash');
  const { t } = useTranslation();

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const allPatients: Patient[] = await networkService.invoke('patients:getAll');
      const pm: Record<string, Patient> = {};
      allPatients.forEach(p => pm[p.id] = p);
      setPatients(pm);

      const visitResults: Visit[] = [];
      await Promise.all(allPatients.map(async p => {
        const pvs: Visit[] = await networkService.invoke('visits:getByPatient', p.id);
        visitResults.push(...pvs);
      }));
      setVisits(visitResults.sort((a, b) => b.visitDate - a.visitDate));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleIndividualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showPayModal || !payAmount) return;
    await networkService.invoke('payments:create', {
      visitId: showPayModal.id,
      patientId: showPayModal.patientId,
      amount: parseFloat(payAmount),
      method: payMethod,
    });
    setShowPayModal(null);
    setPayAmount('');
    loadAll();
  };

  const handleBatchSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showAccountModal || !payAmount) return;
    await networkService.invoke('payments:settleBatch', {
      patientId: showAccountModal.patient.id,
      amount: parseFloat(payAmount),
      method: payMethod,
    });
    setShowAccountModal(null);
    setPayAmount('');
    loadAll();
  };

  const handlePrintBill = async (v: Visit) => {
    const p = patients[v.patientId];
    if (!p) return;
    
    const htmlTemplate = `
      <!DOCTYPE html>
      <html dir="${document.documentElement.dir}">
      <head>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&family=Tajawal:wght@400;500;700&display=swap');
          body { font-family: 'Tajawal', 'Cairo', 'Inter', sans-serif; color: #1e293b; padding: 40px; }
          .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px; }
          .clinic-info h1 { margin: 0 0 5px 0; color: #3b82f6; font-size: 24px; font-weight: 700; }
          .clinic-info p { margin: 0; color: #64748b; font-size: 14px; }
          .doc-type { text-align: ${document.documentElement.dir === 'rtl' ? 'left' : 'right'}; }
          .doc-type h2 { margin: 0; color: #0f172a; font-size: 24px; text-transform: uppercase; }
          .grid { display: flex; justify-content: space-between; background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
          .field { display: flex; flex-direction: column; }
          .label { font-size: 12px; color: #64748b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px; }
          .value { font-size: 15px; color: #0f172a; font-weight: 600; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
          th { background: #f1f5f9; padding: 12px; text-align: ${document.documentElement.dir === 'rtl' ? 'right' : 'left'}; font-size: 12px; color: #64748b; text-transform: uppercase; }
          td { padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
          .total-box { margin-inline-start: auto; width: 300px; background: #f8fafc; padding: 20px; border-radius: 8px; }
          .total-row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
          .total-row.grand { font-size: 18px; font-weight: 700; color: #0f172a; border-top: 2px solid #e2e8f0; padding-top: 10px; margin-bottom: 0; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="clinic-info">
            <h1>MonCabinet</h1>
            <p>${t('auth.subtitle')}</p>
          </div>
          <div class="doc-type">
            <h2>${t('billing.title')}</h2>
          </div>
        </div>
        
        <div class="grid">
          <div class="field">
            <div class="label">${t('billing.patient')}</div>
            <div class="value">${p.firstName} ${p.lastName}</div>
          </div>
          <div class="field">
            <div class="label">${t('billing.date')}</div>
            <div class="value">${new Date(v.visitDate).toLocaleDateString()}</div>
          </div>
          <div class="field">
            <div class="label">${t('billing.status')}</div>
            <div class="value">${v.paymentStatus.toUpperCase()}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>${t('consultation.complaint')}</th>
              <th>${t('billing.total')}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>${v.chiefComplaint || 'Consultation'}</td>
              <td style="font-weight: 600;">${v.totalAmount} DT</td>
            </tr>
          </tbody>
        </table>

        <div class="total-box">
          <div class="total-row"><span>${t('billing.total')}:</span> <span>${v.totalAmount} DT</span></div>
          <div class="total-row"><span>${t('billing.paid')}:</span> <span style="color: #10b981;">${v.amountPaid} DT</span></div>
          <div class="total-row grand"><span>${t('billing.debt')}:</span> <span style="color: #ef4444;">${v.totalAmount - v.amountPaid} DT</span></div>
        </div>
      </body>
      </html>
    `;

    try {
      const path = await networkService.invoke('pdf:generate', { htmlData: htmlTemplate, filename: `Bill_${p.firstName}_${p.lastName}.pdf`, rawHtml: true });
      await networkService.invoke('attachments:open', path);
    } catch (e) {
      console.error('Failed to print bill:', e);
      alert('Failed to generate PDF. Make sure nothing is blocking the file system.');
    }
  };

  const filteredVisits = visits.filter(v => filterStatus === 'all' ? true : v.paymentStatus === filterStatus);

  const accounts: PatientAccount[] = Object.values(patients).map(p => {
    const pVisits = visits.filter(v => v.patientId === p.id && v.paymentStatus !== 'paid');
    const debt = pVisits.reduce((s, v) => s + (v.totalAmount - v.amountPaid), 0);
    return { patient: p, totalDebt: debt, unpaidVisits: pVisits.length };
  }).filter(acc => acc.totalDebt > 0).sort((a, b) => b.totalDebt - a.totalDebt);

  const totalRevenue = visits.reduce((s, v) => s + v.amountPaid, 0);
  const outstandingDebt = visits.reduce((s, v) => s + (v.totalAmount - v.amountPaid), 0);

  return (
    <div>
      <div className="top-header">
        <h1>{t('billing.title')}</h1>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className={`btn ${activeTab === 'individual' ? 'btn-primary' : 'btn-glass'}`} onClick={() => setActiveTab('individual')}>{t('billing.detailedHistory')}</button>
          <button className={`btn ${activeTab === 'accounts' ? 'btn-primary' : 'btn-glass'}`} onClick={() => setActiveTab('accounts')}>{t('billing.patientAccounts')}</button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="glass-panel animate-in" style={{ padding: '1.25rem', borderInlineStart: '4px solid var(--color-success)' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>{t('billing.revenue')}</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-success)' }}>{totalRevenue.toLocaleString()} DT</div>
        </div>
        <div className="glass-panel animate-in" style={{ padding: '1.25rem', borderInlineStart: '4px solid var(--color-danger)' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>{t('billing.debt')}</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-danger)' }}>{outstandingDebt.toLocaleString()} DT</div>
        </div>
        <div className="glass-panel animate-in" style={{ padding: '1.25rem', borderInlineStart: '4px solid var(--color-primary)' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>{t('billing.totalConsultations')}</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{visits.length}</div>
        </div>
      </div>

      {activeTab === 'individual' ? (
        <>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            {(['all', 'unpaid', 'partial', 'paid'] as const).map(f => {
              const filterMap = {
                all: t('common.all'),
                unpaid: t('billing.filterUnpaid'),
                partial: t('billing.filterPartial'),
                paid: t('billing.filterPaid')
              };
              return (
                <button key={f} onClick={() => setFilterStatus(f)}
                  className={filterStatus === f ? 'btn btn-primary' : 'btn btn-glass'}
                  style={{ textTransform: 'capitalize', fontSize: '0.85rem', padding: '0.35rem 0.8rem' }}>
                  {filterMap[f]}
                </button>
              );
            })}
          </div>

          <div className="glass-panel animate-in" style={{ padding: 0, overflow: 'hidden' }}>
            {loading ? <div style={{ padding: '3rem', textAlign: 'center' }}>Loading...</div> : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead style={{ background: 'var(--bg-surface-hover)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  <tr>
                    <th style={{ padding: '1rem', textAlign: 'left' }}>{t('billing.date')}</th>
                    <th style={{ padding: '1rem', textAlign: 'left' }}>{t('billing.patient')}</th>
                    <th style={{ padding: '1rem', textAlign: 'right' }}>{t('billing.total')}</th>
                    <th style={{ padding: '1rem', textAlign: 'right' }}>{t('billing.paid')}</th>
                    <th style={{ padding: '1rem', textAlign: 'center' }}>{t('billing.status')}</th>
                    <th style={{ padding: '1rem', textAlign: 'right' }}>{t('billing.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVisits.map(v => (
                    <tr key={v.id} style={{ borderTop: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '1rem', fontSize: '0.875rem' }}>{new Date(v.visitDate).toLocaleDateString()}</td>
                      <td style={{ padding: '1rem' }}><strong>{patients[v.patientId]?.firstName} {patients[v.patientId]?.lastName}</strong></td>
                      <td style={{ padding: '1rem', textAlign: 'right' }}>{v.totalAmount} DT</td>
                      <td style={{ padding: '1rem', textAlign: 'right', color: 'var(--color-success)' }}>{v.amountPaid} DT</td>
                      <td style={{ padding: '1rem', textAlign: 'center' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: '10px', background: v.paymentStatus === 'paid' ? '#10b98120' : '#ef444420', color: v.paymentStatus === 'paid' ? '#10b981' : '#ef4444' }}>
                          {v.paymentStatus.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '1rem', textAlign: 'right', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                        {v.paymentStatus !== 'paid' && (
                          <button className="btn btn-primary" style={{ fontSize: '0.75rem' }} onClick={() => {
                            setShowPayModal(v);
                            setPayAmount(String(v.totalAmount - v.amountPaid));
                          }}>{t('billing.payVisit')}</button>
                        )}
                        <button className="btn btn-glass" style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }} onClick={() => handlePrintBill(v)}>
                          {t('billing.printBill')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <div className="glass-panel animate-in" style={{ padding: 0, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: 'var(--bg-surface-hover)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left' }}>{t('billing.patient')}</th>
                <th style={{ padding: '1rem', textAlign: 'center' }}>{t('billing.unpaid')}</th>
                <th style={{ padding: '1rem', textAlign: 'right' }}>{t('billing.debt')}</th>
                <th style={{ padding: '1rem', textAlign: 'right' }}>{t('billing.action')}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map(acc => (
                <tr key={acc.patient.id} style={{ borderTop: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 600 }}>{acc.patient.firstName} {acc.patient.lastName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{acc.patient.phone}</div>
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'center' }}>
                    <span style={{ background: 'var(--bg-surface-hover)', padding: '0.2rem 0.75rem', borderRadius: 'var(--radius-md)', fontWeight: 600 }}>{acc.unpaidVisits}</span>
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right', fontWeight: 700, color: 'var(--color-danger)' }}>{acc.totalDebt.toLocaleString()} DT</td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button className="btn btn-primary" onClick={() => {
                      setShowAccountModal(acc);
                      setPayAmount(String(acc.totalDebt));
                    }}>{t('billing.settleAccount')}</button>
                  </td>
                </tr>
              ))}
              {accounts.length === 0 && <tr><td colSpan={4} style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>{t('billing.noDebt')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* Payment Modals (merged logic) */}
      {(showPayModal || showAccountModal) && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => { setShowPayModal(null); setShowAccountModal(null); }}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 400, background: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
            <div style={{ padding: '1.25rem', borderBottom: '1px solid var(--border-color)' }}>
              <h3 style={{ margin: 0 }}>{t('billing.recordPayment')}</h3>
            </div>
            <form onSubmit={showPayModal ? handleIndividualPayment : handleBatchSettlement} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ background: 'var(--bg-surface-hover)', padding: '0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.9rem' }}>
                <strong>{showPayModal ? `${patients[showPayModal.patientId]?.firstName} ${patients[showPayModal.patientId]?.lastName}` : `${showAccountModal?.patient.firstName} ${showAccountModal?.patient.lastName}`}</strong>
                <div style={{ color: 'var(--color-danger)', fontWeight: 600 }}>{t('billing.totalDue')} {payAmount} DT</div>
              </div>
              <input className="input" type="number" placeholder={t('billing.paymentAmount')} required value={payAmount} onChange={e => setPayAmount(e.target.value)} />
              <select className="input" value={payMethod} onChange={e => setPayMethod(e.target.value as any)}>
                <option value="cash">💵 {t('billing.cash')}</option>
                <option value="card">💳 {t('billing.card')}</option>
                <option value="insurance">🏥 {t('billing.insurance')}</option>
              </select>
              <button className="btn btn-primary" type="submit" style={{ padding: '0.75rem' }}>{t('billing.confirmPayment')}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

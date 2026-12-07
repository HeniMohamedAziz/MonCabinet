import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { networkService } from '../services/NetworkService';

export default function VisitsView() {
  const [visits, setVisits] = useState<any[]>([]);
  const location = useLocation();

  const patientId = new URLSearchParams(location.search).get('patientId');

  useEffect(() => {
    if (patientId) {
      loadVisits();
    }
  }, [patientId]);

  const loadVisits = async () => {
    try {
      const data = await networkService.invoke('visits:getByPatient', patientId);
      setVisits(data);
    } catch (e) {
      console.error(e);
    }
  };


  if (!patientId) {
    return <p>Please select a patient to view their visits.</p>;
  }

  return (
    <div>
      <div className="top-header">
        <h2>Patient Consultations</h2>
        <button className="btn btn-primary">+ New Visit</button>
      </div>
      
      <div className="glass-panel animate-in">
        {visits.length === 0 ? (
          <p>No past visits recorded.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {visits.map(v => (
              <div key={v.id} style={{ border: '1px solid var(--border-color)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <h4>{new Date(v.visitDate).toLocaleString()}</h4>
                <p><strong>Complaint:</strong> {v.chiefComplaint}</p>
                <p><strong>Notes:</strong> {v.clinicalNotes}</p>
                <p><strong>Diagnosis:</strong> {v.diagnosis}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

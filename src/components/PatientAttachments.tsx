import { useState, useEffect } from 'react';
import { networkService } from '../services/NetworkService';

type Attachment = {
  id: string;
  patientId: string;
  fileName: string;
  filePath: string;
  fileType: 'pdf' | 'png' | 'svg';
  uploadedBy: string;
  uploadedAt: number;
};

interface PatientAttachmentsProps {
  patientId: string;
  role: 'doctor' | 'secretary';
}

const FILE_ICONS: Record<string, string> = {
  pdf: '📄',
  png: '🖼️',
  svg: '🎨',
};

const TYPE_COLORS: Record<string, string> = {
  pdf: '#ef4444',
  png: '#3b82f6',
  svg: '#8b5cf6',
};

export default function PatientAttachments({ patientId, role }: PatientAttachmentsProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    load();
  }, [patientId]);

  const load = async () => {
    setLoading(true);
    try {
      const data = await networkService.invoke('attachments:getByPatient', patientId);
      setAttachments(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    setUploading(true);
    try {
      const record = await networkService.invoke('attachments:add', {
        patientId,
        uploadedBy: role,
      });
      if (record) {
        setAttachments(prev => [...prev, record]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setUploading(false);
    }
  };

  const handleOpen = async (filePath: string) => {
    try {
      await networkService.invoke('attachments:open', filePath);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await networkService.invoke('attachments:delete', id);
      setAttachments(prev => prev.filter(a => a.id !== id));
    } catch (e) {
      console.error(e);
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <div style={{ marginTop: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{
            display: 'inline-block', width: 3, height: 18,
            background: 'linear-gradient(to bottom, var(--color-primary), var(--color-secondary))',
            borderRadius: 2,
          }} />
          <h4 style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Attachments {attachments.length > 0 && `(${attachments.length})`}
          </h4>
        </div>
        <button
          className="btn btn-glass"
          style={{ fontSize: '0.75rem', padding: '0.25rem 0.65rem' }}
          onClick={handleAdd}
          disabled={uploading}
        >
          {uploading ? 'Picking…' : '📎 Add File'}
        </button>
      </div>

      {/* File list */}
      {loading ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', margin: 0 }}>Loading…</p>
      ) : attachments.length === 0 ? (
        <div
          style={{
            padding: '1.25rem',
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: '0.8rem',
            background: 'var(--bg-surface-hover)',
            borderRadius: 'var(--radius-md)',
            border: '2px dashed var(--border-color)',
            cursor: 'pointer',
          }}
          onClick={handleAdd}
        >
          <div style={{ fontSize: '1.5rem', marginBottom: '0.3rem' }}>📁</div>
          Click to attach a PDF, PNG or SVG file
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {attachments.map(att => (
            <div
              key={att.id}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.55rem 0.85rem',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                transition: 'background 0.12s',
              }}
            >
              {/* File type badge */}
              <span style={{
                background: (TYPE_COLORS[att.fileType] ?? '#64748b') + '18',
                color: TYPE_COLORS[att.fileType] ?? '#64748b',
                borderRadius: 'var(--radius-sm)',
                padding: '0.1rem 0.45rem',
                fontSize: '0.68rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                whiteSpace: 'nowrap',
              }}>
                {FILE_ICONS[att.fileType]} {att.fileType}
              </span>

              {/* File name */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {att.fileName}
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  by {att.uploadedBy} · {formatDate(att.uploadedAt)}
                </div>
              </div>

              {/* Open button */}
              <button
                className="btn btn-glass"
                style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}
                onClick={() => handleOpen(att.filePath)}
                title="Open file"
              >
                Open
              </button>

              {/* Delete button */}
              <button
                className="btn btn-glass"
                style={{
                  fontSize: '0.72rem', padding: '0.2rem 0.5rem',
                  color: 'var(--color-danger)', borderColor: 'var(--color-danger)40',
                  opacity: deletingId === att.id ? 0.5 : 1,
                }}
                onClick={() => handleDelete(att.id)}
                disabled={deletingId === att.id}
                title="Delete attachment"
              >
                🗑
              </button>
            </div>
          ))}

          {/* Add more button below list */}
          <button
            className="btn btn-glass"
            style={{ fontSize: '0.75rem', borderStyle: 'dashed', marginTop: '0.2rem' }}
            onClick={handleAdd}
            disabled={uploading}
          >
            {uploading ? 'Picking file…' : '+ Add Another File'}
          </button>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { networkService } from '../services/NetworkService';
import { useTranslation } from '../i18n/context';

export default function NetworkSettings() {
  const currentMode = networkService.getMode();
  const currentIp = networkService.getHostIp();
  
  const [mode, setMode] = useState<'standalone' | 'client'>(currentMode);
  const [targetIp, setTargetIp] = useState(currentIp);
  const [loading, setLoading] = useState(false);
  const { t } = useTranslation();

  const handleSave = () => {
    setLoading(true);
    // Apply changes - this will trigger a reload
    networkService.setMode(mode, targetIp);
  };

  return (
    <div style={{ maxWidth: 600, margin: '0 auto' }}>
      <div className="top-header">
        <h1>{t('network.title')}</h1>
      </div>

      <div className="glass-panel animate-in">
        <div style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>{t('network.connectionMode')}</h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            {t('network.modeDesc')}
          </p>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
            <div 
              onClick={() => setMode('standalone')}
              style={{
                padding: '1rem', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                border: `2px solid ${mode === 'standalone' ? 'var(--color-primary)' : 'var(--border-color)'}`,
                background: mode === 'standalone' ? 'var(--color-primary)05' : 'transparent',
                transition: 'all 0.2s'
              }}>
              <div style={{ fontSize: '1.25rem', marginBottom: '0.25rem' }}>🏠</div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{t('network.standalone')}</div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>{t('network.standaloneDesc')}</p>
            </div>

            <div 
              onClick={() => setMode('client')}
              style={{
                padding: '1rem', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                border: `2px solid ${mode === 'client' ? 'var(--color-primary)' : 'var(--border-color)'}`,
                background: mode === 'client' ? 'var(--color-primary)05' : 'transparent',
                transition: 'all 0.2s'
              }}>
              <div style={{ fontSize: '1.25rem', marginBottom: '0.25rem' }}>🌐</div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{t('network.client')}</div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>{t('network.clientDesc')}</p>
            </div>
          </div>
        </div>

        {mode === 'client' && (
          <div className="animate-in" style={{ marginBottom: '1.5rem', padding: '1rem', background: 'var(--bg-surface-hover)', borderRadius: 'var(--radius-md)' }}>
            <h4 style={{ fontSize: '0.875rem', marginBottom: '0.5rem' }}>{t('network.hostIp')}</h4>
            <input 
              className="input" 
              placeholder={t('network.hostIpPlaceholder')} 
              value={targetIp} 
              onChange={e => setTargetIp(e.target.value)}
            />
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
              {t('network.hostIpDesc')}
            </p>
          </div>
        )}

        {mode === 'standalone' && (
          <div className="animate-in" style={{ marginBottom: '1.5rem', padding: '1rem', background: 'rgba(16, 185, 129, 0.05)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            <h4 style={{ fontSize: '0.875rem', marginBottom: '0.25rem', color: 'var(--color-success)' }}>{t('network.hostInfo')}</h4>
            <p style={{ fontSize: '0.875rem', margin: 0 }}>
              {t('network.hostActive')}
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
              {t('network.hostNetworkDesc')}
            </p>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
          <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
            {loading ? t('common.applying') : t('common.saveRestart')}
          </button>
        </div>
      </div>

      <div className="glass-panel" style={{ marginTop: '1.5rem', padding: '1rem' }}>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span>ℹ️</span> {t('network.refreshWarning')}
        </p>
      </div>
    </div>
  );
}

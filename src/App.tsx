import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation, Outlet, Link } from 'react-router-dom';
import { useState } from 'react';
import { useTranslation } from './i18n/context';
import type { Language } from './i18n/dictionaries';
import './App.css';
import PatientsView from './components/PatientsView';
import QueueView from './components/QueueView';
import BillingView from './components/BillingView';
import AppointmentsView from './components/AppointmentsView';
import NetworkSettings from './components/NetworkSettings';
import ChatSidebar from './components/ChatSidebar';

// Login Screen
function LoginScreen({ onLogin }: { onLogin: (role: 'doctor' | 'secretary') => void }) {
  const { t, language, setLanguage } = useTranslation();

  return (
    <div className="login-container">
      <div className="glass-panel login-card animate-in">
        <div className="brand">
          MonCabinet
        </div>
        <p style={{ textAlign: 'center', margin: '0 0 2rem 0', color: 'var(--text-muted)' }}>
          {t('auth.subtitle')}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input type="email" placeholder="Email" className="input" defaultValue="admin@clinic.local" />
          <input type="password" placeholder={t('auth.password')} className="input" defaultValue="password" />
          <select 
            className="input" 
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            <option value="fr">Français</option>
            <option value="en">English (English)</option>
            <option value="ar">العربية (Arabic)</option>
          </select>
          <button className="btn btn-primary" onClick={() => onLogin('doctor')}>
            🩺 {t('auth.doctor')}
          </button>
          <button className="btn btn-glass" onClick={() => onLogin('secretary')}>
            🗂️ {t('auth.secretary')}
          </button>
        </div>
      </div>
    </div>
  );
}

// Shared Layout
function AppLayout({ role, onLogout }: { role: 'doctor' | 'secretary', onLogout: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const base = `/${role}`;

  const navLinks = [
    { to: base, label: `⏳ ${t('nav.queue')}`, exact: true },
    { to: `${base}/patients`, label: `👤 ${t('nav.patients')}` },
    { to: `${base}/appointments`, label: `📅 ${t('nav.appointments')}` },
    { to: `${base}/billing`, label: `💰 ${t('nav.billing')}` },
    { to: `${base}/settings`, label: `⚙️ ${t('nav.settings')}` },
  ];

  const isActive = (to: string, exact?: boolean) =>
    exact ? location.pathname === to : location.pathname.startsWith(to);

  return (
    <div className="app-layout">
      <div className="sidebar glass-panel">
        <div className="brand">MonCabinet</div>
        <div style={{ marginBottom: '1rem', padding: '0.5rem 0.75rem', background: 'var(--color-primary)15', borderRadius: 'var(--radius-md)', fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {role === 'doctor' ? `🩺 ${t('auth.doctor')}` : `🗂️ ${t('auth.secretary')}`}
        </div>
        {navLinks.map(link => (
          <Link key={link.to} to={link.to}
            className={`nav-link ${isActive(link.to, link.exact) ? 'active' : ''}`}>
            {link.label}
          </Link>
        ))}
        <div style={{ marginTop: 'auto' }}>
          <button className="btn btn-glass" style={{ width: '100%' }} onClick={() => {
            onLogout();
            navigate('/login');
          }}>
            {t('nav.logout')}
          </button>
        </div>
      </div>
      <div className="main-content">
        <Outlet />
      </div>
      
      {/* Real-time LAN Chat */}
      <ChatSidebar role={role} />
    </div>
  );
}

// Main App
function App() {
  const [role, setRole] = useState<'doctor' | 'secretary' | null>(null);

  const handleLogout = () => setRole(null);

  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={
          role ? <Navigate to={`/${role}`} replace /> : <LoginScreen onLogin={(r) => setRole(r)} />
        } />

        {/* Doctor routes */}
        <Route path="/doctor" element={<AppLayout role="doctor" onLogout={handleLogout} />}>
          <Route index element={<QueueView role="doctor" />} />
          <Route path="patients" element={<PatientsView role="doctor" />} />
          <Route path="appointments" element={<AppointmentsView />} />
          <Route path="billing" element={<BillingView />} />
          <Route path="settings" element={<NetworkSettings />} />
        </Route>

        {/* Secretary routes */}
        <Route path="/secretary" element={<AppLayout role="secretary" onLogout={handleLogout} />}>
          <Route index element={<QueueView role="secretary" />} />
          <Route path="patients" element={<PatientsView role="secretary" />} />
          <Route path="appointments" element={<AppointmentsView />} />
          <Route path="billing" element={<BillingView />} />
          <Route path="settings" element={<NetworkSettings />} />
        </Route>

        {/* Redirect */}
        <Route path="*" element={<Navigate to={role ? `/${role}` : '/login'} replace />} />
      </Routes>
    </HashRouter>
  );
}


export default App;

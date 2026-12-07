import { useState, useEffect, useRef } from 'react';
import { networkService } from '../services/NetworkService';
import { useTranslation } from '../i18n/context';

interface Message {
  id: string;
  senderRole: 'doctor' | 'secretary';
  content: string;
  timestamp: number;
}

export default function ChatSidebar({ role }: { role: 'doctor' | 'secretary' }) {
  const [isOpen, setIsOpen] = useState(false);
  const isOpenRef = useRef(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [hasNew, setHasNew] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  // Keep ref in sync with state for the socket listener
  useEffect(() => { isOpenRef.current = isOpen; }, [isOpen]);

  useEffect(() => {
    // Initial history - load only once on mount
    networkService.invoke('chat:getHistory').then(setMessages);

    // Real-time listener
    const handleMessage = (msg: Message) => {
      setMessages(prev => [...prev, msg]);
      if (!isOpenRef.current) setHasNew(true);
    };

    networkService.on('chat:received', handleMessage);
    
    // Cleanup listener on unmount
    return () => {
      networkService.off('chat:received', handleMessage);
    };
  }, []); // Run only once on mount


  useEffect(() => {
    // Scroll to bottom on new messages
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    networkService.sendChatMessage({
      senderRole: role,
      content: input
    });
    setInput('');
  };

  return (
    <>
      {/* Toggle Button - Only show when closed or as a floating badge */}
      {!isOpen && (
        <button 
          onClick={() => { setIsOpen(true); setHasNew(false); }}
          style={{
            position: 'fixed', bottom: '2rem', insetInlineEnd: '2rem', zIndex: 2000,
            width: '60px', height: '60px', borderRadius: '50%', border: 'none',
            background: hasNew ? 'var(--color-danger)' : 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
            color: '#fff', fontSize: '1.5rem', cursor: 'pointer',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
          }}>
          {hasNew ? '🔔' : '💬'}
        </button>
      )}

      {/* Sidebar Panel */}
      <div style={{
        position: 'fixed', top: 0, insetInlineEnd: isOpen ? 0 : '-420px', bottom: 0,
        width: '380px', zIndex: 1999, background: 'var(--bg-surface)',
        boxShadow: '-10px 0 30px rgba(0,0,0,0.1)',
        display: 'flex', flexDirection: 'column', transition: 'inset-inline-end 0.3s ease-out',
        borderInlineStart: '1px solid var(--border-color)'
      }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-surface-hover)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{t('chat.title')}</h3>
            <div className="status-pill status-online">{t('chat.live')}</div>
          </div>
          <button 
            className="btn btn-glass" 
            style={{ padding: '0.25rem 0.6rem', fontSize: '1.1rem' }}
            onClick={() => setIsOpen(false)}>
            ✕
          </button>
        </div>


        <div ref={scrollRef} className="message-list" style={{ flex: 1, padding: '1.5rem' }}>
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: '2rem' }}>
              {t('chat.empty')}
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={msg.id || i} className={`message message-${msg.senderRole}`}>
              <div className="message-info">{msg.senderRole === 'doctor' ? t('auth.doctor') : t('auth.secretary')}</div>
              {msg.content}
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} style={{ padding: '1.25rem', borderTop: '1px solid var(--border-color)', display: 'flex', gap: '0.75rem' }}>
          <input 
            className="input" 
            placeholder={t('chat.placeholder')} 
            value={input} 
            onChange={e => setInput(e.target.value)} 
          />
          <button className="btn btn-primary" type="submit" style={{ padding: '0.5rem 1rem' }}>{t('chat.send')}</button>
        </form>
      </div>
    </>
  );
}

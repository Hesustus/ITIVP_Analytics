import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

export function SocketWidget() {
  const role = localStorage.getItem('role');
  const userId = localStorage.getItem('userId') || '1'; // В идеале брать из токена, но пока так
  const userName = localStorage.getItem('userEmail') || 'Гость';
  
  const [socket, setSocket] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (role === 'admin') return; // Админу этот виджет не нужен

    const newSocket = io('http://localhost:5500');
    setSocket(newSocket);

    newSocket.emit('join_support', { userId, userName, role });

    newSocket.on('support_message', (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    return () => newSocket.disconnect();
  }, [role, userId, userName]);

  useEffect(() => {
    if (isOpen) chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (input.trim() && socket) {
      socket.emit('support_message', { userId, userName, text: input });
      setInput('');
    }
  };

  if (role === 'admin') return null;

  return (
    <>


      {/* Плавающая кнопка чата */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        style={{
          position: 'fixed', bottom: '20px', right: '20px',
          width: '60px', height: '60px', borderRadius: '50%',
          background: '#9AA1FF', color: '#fff', border: 'none',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)', cursor: 'pointer',
          zIndex: 1000, fontSize: '24px'
        }}
      >
        {isOpen ? '✕' : '💬'}
      </button>

      {/* Окно чата */}
      {isOpen && (
        <div style={{
          position: 'fixed', bottom: '90px', right: '20px',
          width: '320px', height: '450px', background: '#fff',
          borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          zIndex: 1000, border: '1px solid #E5E7EB'
        }}>
          <div style={{ background: '#F8F9FC', padding: '1rem', borderBottom: '1px solid #E5E7EB' }}>
            <h3 style={{ margin: 0, fontSize: '1rem' }}>Чат поддержки</h3>
            <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>Вы: {userName}</span>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {messages.map((msg, i) => (
              <div key={i} style={{
                alignSelf: msg.user === userName ? 'flex-end' : 'flex-start',
                background: msg.user === 'Система' ? '#F3F4F6' : (msg.user === userName ? '#9AA1FF' : '#fff'),
                color: msg.user === 'Система' ? '#6B7280' : (msg.user === userName ? '#fff' : '#1A1D26'),
                padding: '0.5rem 0.75rem', borderRadius: '8px', maxWidth: '85%',
                border: msg.user !== 'Система' && msg.user !== userName ? '1px solid #E5E7EB' : 'none',
                fontSize: '0.9rem'
              }}>
                {msg.user !== 'Система' && <div style={{ fontSize: '0.7rem', opacity: 0.8, marginBottom: '0.2rem' }}>{msg.user}</div>}
                {msg.text}
                <div style={{ fontSize: '0.65rem', opacity: 0.6, textAlign: 'right', marginTop: '0.2rem' }}>{msg.time}</div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendMessage} style={{ display: 'flex', borderTop: '1px solid #E5E7EB', padding: '0.5rem' }}>
            <input 
              type="text" 
              value={input} 
              onChange={(e) => setInput(e.target.value)}
              placeholder="Введите сообщение..."
              style={{ flex: 1, border: 'none', outline: 'none', padding: '0.5rem' }}
            />
            <button type="submit" style={{ background: '#9AA1FF', color: '#fff', border: 'none', borderRadius: '6px', padding: '0.5rem 1rem', cursor: 'pointer' }}>
              ➤
            </button>
          </form>
        </div>
      )}
    </>
  );
}
import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

export function SocketWidget() {
  const role = localStorage.getItem('role');
  const userName = localStorage.getItem('email') || 'Гость';
  const userId = localStorage.getItem('email') || 'user_1'; // Используем email как ID
  
  const [socket, setSocket] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isAdminTyping, setIsAdminTyping] = useState(false);
  
  const chatEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    if (role === 'admin') return; // Если это админ, виджет ему не нужен

    const newSocket = io('http://localhost:5500');
    setSocket(newSocket);

    // Заходим в свою приватную комнату
    newSocket.emit('join_support', { userId, userName, role });

    // Получаем сообщения от сервера
    newSocket.on('support_message', (msg) => {
      setMessages((prev) => [...prev, msg]);
      setIsAdminTyping(false); // Админ отправил сообщение, значит перестал печатать
    });

    // Слушаем событие "админ печатает"
    newSocket.on('admin_typing', ({ isTyping }) => {
      setIsAdminTyping(isTyping);
    });

    return () => newSocket.disconnect();
  }, [role, userId, userName]);

  // Автоскролл вниз при новом сообщении или индикаторе
  useEffect(() => {
    if (isOpen) chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen, isAdminTyping]);

  // Отправка события "печатаю" на сервер
  const handleInputChange = (e) => {
    setInput(e.target.value);
    if (socket) {
      socket.emit('user_typing', { userId, isTyping: true });
      
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('user_typing', { userId, isTyping: false });
      }, 1500);
    }
  };

  const sendMessage = (e) => {
    e.preventDefault();
    if (input.trim() && socket) {
      socket.emit('support_message', { userId, userName, text: input });
      socket.emit('user_typing', { userId, isTyping: false }); // Остановили печать
      setInput('');
      clearTimeout(typingTimeoutRef.current);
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
          zIndex: 1000, fontSize: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}
      >
        {isOpen ? '×' : '💬'}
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
          <div style={{ background: '#F8F9FC', padding: '1rem', borderBottom: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>Чат поддержки</h3>
              <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>Вы: {userName}</span>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {messages.map((msg, i) => (
              <div key={i} style={{
                alignSelf: msg.from === 'admin' ? 'flex-start' : 'flex-end',
                background: msg.from === 'admin' ? '#F3F4F6' : '#9AA1FF',
                color: msg.from === 'admin' ? '#1A1D26' : '#fff',
                padding: '0.5rem 0.75rem', borderRadius: '8px', maxWidth: '85%',
                fontSize: '0.9rem'
              }}>
                {msg.from === 'admin' && <div style={{ fontSize: '0.7rem', opacity: 0.8, marginBottom: '0.2rem' }}>Поддержка</div>}
                {msg.text}
                <div style={{ fontSize: '0.65rem', opacity: 0.6, textAlign: 'right', marginTop: '0.2rem' }}>{msg.time}</div>
              </div>
            ))}
            
            {isAdminTyping && (
              <div style={{ fontSize: '0.8rem', color: '#6B7280', fontStyle: 'italic', padding: '0 0.5rem' }}>
                Админ печатает...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendMessage} style={{ display: 'flex', borderTop: '1px solid #E5E7EB', padding: '0.5rem' }}>
            <input 
              type="text" 
              value={input} 
              onChange={handleInputChange}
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
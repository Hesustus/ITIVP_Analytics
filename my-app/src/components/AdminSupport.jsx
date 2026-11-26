import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

export function AdminSupport() {
  const [socket, setSocket] = useState(null);
  const [activeUsers, setActiveUsers] = useState({}); // { email: "Имя пользователя" }
  const [selectedUser, setSelectedUser] = useState(null); // { id: email, name: "Имя" }
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isUserTyping, setIsUserTyping] = useState(false);
  
  const chatEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    const newSocket = io('http://localhost:5500');
    setSocket(newSocket);

    newSocket.emit('join_support', { role: 'admin' });

    // Когда юзер заходит на сайт
    newSocket.on('user_online', ({ userId, userName }) => {
      setActiveUsers(prev => ({ ...prev, [userId]: userName }));
    });

    // Когда приходит сообщение от юзера
    newSocket.on('new_support_message', (msg) => {
      // Добавляем в список активных, если его там нет
      setActiveUsers(prev => ({ ...prev, [msg.userId]: msg.userName }));
      setMessages(prev => [...prev, { ...msg, from: 'user' }]);
    });

    // Слушаем событие "юзер печатает"
    newSocket.on('user_typing', ({ userId, isTyping }) => {
      // Показываем статус печати только если открыт именно этот диалог
      if (selectedUser && String(selectedUser.id) === String(userId)) {
        setIsUserTyping(isTyping);
      }
    });

    return () => newSocket.disconnect();
  }, [selectedUser]); // Добавляем selectedUser в зависимости, чтобы замыкание видело актуальный диалог

  // Автоскролл
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, selectedUser, isUserTyping]);

  // Обработка ввода админом
  const handleAdminInputChange = (e) => {
    setInput(e.target.value);
    if (socket && selectedUser) {
      socket.emit('admin_typing', { targetUserId: selectedUser.id, isTyping: true });
      
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('admin_typing', { targetUserId: selectedUser.id, isTyping: false });
      }, 1500);
    }
  };

  const sendReply = (e) => {
    e.preventDefault();
    if (input.trim() && socket && selectedUser) {
      socket.emit('admin_reply', { targetUserId: selectedUser.id, text: input });
      socket.emit('admin_typing', { targetUserId: selectedUser.id, isTyping: false });
      
      setMessages(prev => [...prev, { text: input, from: 'admin', time: new Date().toLocaleTimeString('ru-RU'), userId: selectedUser.id }]);
      setInput('');
      clearTimeout(typingTimeoutRef.current);
    }
  };

  const currentUserMessages = messages.filter(m => 
    String(m.userId) === String(selectedUser?.id) || 
    (m.from === 'admin' && selectedUser)
  );

  return (
    <div className="admin-support" style={{ display: 'flex', height: 'calc(100vh - 130px)', gap: '1.5rem' }}>
      
      <aside style={{ flex: '0 0 300px', background: '#fff', borderRadius: '12px', border: '1px solid #E5E7EB', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        <h2 style={{ padding: '1rem', borderBottom: '1px solid #E5E7EB', margin: 0, fontSize: '1.1rem' }}>
          Активные чаты ({Object.keys(activeUsers).length})
        </h2>
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {Object.entries(activeUsers).map(([id, name]) => (
            <div 
              key={id} 
              onClick={() => setSelectedUser({ id, name })}
              style={{ 
                padding: '1rem', borderBottom: '1px solid #F3F4F6', cursor: 'pointer', 
                background: selectedUser?.id === id ? '#EEF2FF' : 'transparent',
                transition: 'background 0.2s'
              }}
            >
              <strong>{name}</strong>
              {isUserTyping && selectedUser?.id === id && (
                <div style={{ fontSize: '0.75rem', color: '#9AA1FF', marginTop: '0.25rem' }}>Печатает...</div>
              )}
            </div>
          ))}
          {Object.keys(activeUsers).length === 0 && (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#6B7280', fontSize: '0.9rem' }}>
              Нет активных пользователей
            </div>
          )}
        </div>
      </aside>

      {/* Окно чата */}
      <main style={{ flex: 1, background: '#fff', borderRadius: '12px', border: '1px solid #E5E7EB', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {selectedUser ? (
          <>
            <div style={{ padding: '1rem', borderBottom: '1px solid #E5E7EB', background: '#F8F9FC' }}>
              <h3 style={{ margin: 0 }}>Диалог с {selectedUser.name}</h3>
            </div>
            
            <div style={{ flex: 1, padding: '1rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {currentUserMessages.map((msg, i) => (
                 <div key={i} style={{ 
                   alignSelf: msg.from === 'admin' ? 'flex-end' : 'flex-start', 
                   background: msg.from === 'admin' ? '#9AA1FF' : '#F3F4F6', 
                   color: msg.from === 'admin' ? '#fff' : '#1A1D26', 
                   padding: '0.5rem 1rem', borderRadius: '8px', maxWidth: '70%' 
                 }}>
                   {msg.text}
                   <div style={{ fontSize: '0.65rem', opacity: 0.7, textAlign: 'right', marginTop: '0.2rem' }}>{msg.time}</div>
                 </div>
              ))}
              
              {isUserTyping && (
                <div style={{ fontSize: '0.8rem', color: '#6B7280', fontStyle: 'italic' }}>
                  Пользователь печатает...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={sendReply} style={{ padding: '1rem', borderTop: '1px solid #E5E7EB', display: 'flex', gap: '0.5rem' }}>
              <input 
                type="text" 
                value={input} 
                onChange={handleAdminInputChange} 
                placeholder="Ответить..." 
                style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB', outline: 'none' }} 
              />
              <button type="submit" style={{ background: '#9AA1FF', color: '#fff', border: 'none', borderRadius: '8px', padding: '0 1.5rem', cursor: 'pointer', fontWeight: 'bold' }}>
                Отправить
              </button>
            </form>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#6B7280' }}>
            Выберите пользователя слева, чтобы начать диалог
          </div>
        )}
      </main>
    </div>
  );
}
import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

export function AdminSupport() {
  const [socket, setSocket] = useState(null);
  const [activeUsers, setActiveUsers] = useState({}); // { userId: userName }
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const chatEndRef = useRef(null);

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
      setActiveUsers(prev => ({ ...prev, [msg.userId]: msg.userName })); // Добавляем в список, если его там нет
      setMessages(prev => {
        // Сохраняем сообщение только если это открытый диалог (или можно хранить всё в объекте)
        // Для простоты будем хранить всё в массиве, а фильтровать по selectedUser при рендере
        return [...prev, { ...msg, from: 'user' }];
      });
    });

    return () => newSocket.disconnect();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, selectedUser]);

  const sendReply = (e) => {
    e.preventDefault();
    if (input.trim() && socket && selectedUser) {
      socket.emit('admin_reply', { targetUserId: selectedUser.id, text: input });
      // Добавляем свой ответ в локальный стейт
      setMessages(prev => [...prev, { text: input, from: 'admin', time: new Date().toLocaleTimeString('ru-RU') }]);
      setInput('');
    }
  };

  const currentUserMessages = messages.filter(m => m.userId === selectedUser?.id || (m.from === 'admin' && selectedUser)); 
  // (Примечание: логику фильтрации лучше допилить, чтобы админ видел ответы только выбранному юзеру)

  return (
    <div className="admin-support" style={{ display: 'flex', height: 'calc(100vh - 130px)', gap: '1.5rem' }}>
      {/* Список юзеров */}
      <aside style={{ flex: '0 0 300px', background: '#fff', borderRadius: '12px', border: '1px solid #E5E7EB', overflowY: 'auto' }}>
        <h2 style={{ padding: '1rem', borderBottom: '1px solid #E5E7EB', margin: 0, fontSize: '1.1rem' }}>Онлайн ({Object.keys(activeUsers).length})</h2>
        {Object.entries(activeUsers).map(([id, name]) => (
          <div 
            key={id} 
            onClick={() => setSelectedUser({ id, name })}
            style={{ padding: '1rem', borderBottom: '1px solid #F3F4F6', cursor: 'pointer', background: selectedUser?.id === id ? '#EEF2FF' : 'transparent' }}
          >
            <strong>{name}</strong> (ID: {id})
          </div>
        ))}
      </aside>

      {/* Окно чата */}
      <main style={{ flex: 1, background: '#fff', borderRadius: '12px', border: '1px solid #E5E7EB', display: 'flex', flexDirection: 'column' }}>
        {selectedUser ? (
          <>
            <div style={{ padding: '1rem', borderBottom: '1px solid #E5E7EB', background: '#F8F9FC' }}>
              <h3 style={{ margin: 0 }}>Диалог с {selectedUser.name}</h3>
            </div>
            <div style={{ flex: 1, padding: '1rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {currentUserMessages.map((msg, i) => (
                 <div key={i} style={{ alignSelf: msg.from === 'admin' ? 'flex-end' : 'flex-start', background: msg.from === 'admin' ? '#9AA1FF' : '#F3F4F6', color: msg.from === 'admin' ? '#fff' : '#1A1D26', padding: '0.5rem 1rem', borderRadius: '8px', maxWidth: '70%' }}>
                   {msg.text}
                 </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={sendReply} style={{ padding: '1rem', borderTop: '1px solid #E5E7EB', display: 'flex', gap: '0.5rem' }}>
              <input type="text" value={input} onChange={e => setInput(e.target.value)} placeholder="Ответить..." style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', border: '1px solid #E5E7EB' }} />
              <button type="submit" style={{ background: '#9AA1FF', color: '#fff', border: 'none', borderRadius: '8px', padding: '0 1.5rem', cursor: 'pointer' }}>Отправить</button>
            </form>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#6B7280' }}>Выберите пользователя для ответа</div>
        )}
      </main>
    </div>
  );
}
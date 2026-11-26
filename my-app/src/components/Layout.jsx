import { SocketWidget } from './SocketWidget';

export function Layout({ children, onLogout, onNavigate }) {
  // Читаем роль ВНУТРИ компонента, чтобы при каждом рендере она была актуальной
  const role = localStorage.getItem('role'); 

  return (
    <>
      <header className="main-header">
        <div className="header-container">
          <div className="logo" onClick={() => onNavigate('home')} style={{ cursor: 'pointer' }}>
            Hesustus Analytics
          </div>
          <nav className="header-nav">
            {/* Кнопка "Поддержка" должна быть здесь, внутри навигации */}
            {role === 'admin' && (
              <button className="nav-link" onClick={() => onNavigate('admin')}>
                Поддержка
              </button>
            )}
            <button className="nav-link" onClick={() => onNavigate('profile')}>
              Профиль
            </button>
            <button onClick={onLogout} className="btn-logout">
              Выйти
            </button>
          </nav>
        </div>
      </header>
      <div className="main-content">
        {children}
      </div>
      <SocketWidget />
    </>
  );
}
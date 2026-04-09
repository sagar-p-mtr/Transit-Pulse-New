import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Navbar() {
  const { isAuthenticated, logout, user } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const profileName = user?.user_name || 'User';
  const profileInitial = profileName?.trim()?.charAt(0)?.toUpperCase() || 'U';

  return (
    <header className="navbar">
      <div className="brand">Transit Pulse</div>
      <nav className="nav-right">
        <Link className={location.pathname === '/' ? 'nav-btn active' : 'nav-btn'} to="/">
          Home
        </Link>
        <Link
          className={location.pathname === '/live-tracking' ? 'nav-btn active' : 'nav-btn'}
          to="/live-tracking"
        >
          Live Tracking
        </Link>
        {isAuthenticated ? (
          <div className="profile-menu" ref={menuRef}>
            <button
              type="button"
              className="profile-bubble"
              onClick={() => setMenuOpen((value) => !value)}
              aria-label="Open profile menu"
            >
              {profileInitial}
            </button>

            {menuOpen && (
              <div className="profile-dropdown">
                <div className="profile-name">{profileName}</div>
                <button
                  type="button"
                  className="profile-logout"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link className={location.pathname === '/login' ? 'nav-btn active' : 'nav-btn'} to="/login">
            Login
          </Link>
        )}
      </nav>
    </header>
  );
}

export default Navbar;

import { Link, useLocation } from 'react-router-dom';

function Navbar() {
  const location = useLocation();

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
      </nav>
    </header>
  );
}

export default Navbar;

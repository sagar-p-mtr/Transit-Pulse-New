import { FaBus, FaRoute, FaUsers } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';

const HOME_VISITOR_COUNT_KEY = 'transit_pulse_home_visitor_count';
const countedVisitKeys = new Set();

const stats = [
  { icon: <FaBus />, value: '60', label: 'Buses Tracked' },
  { icon: <FaUsers />, value: '85', label: 'Active Users' },
  { icon: <FaRoute />, value: '10', label: 'Routes Covered' }
];

function HomePage() {
  const [showManual, setShowManual] = useState(false);
  const [visitorCount, setVisitorCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    const storedCount = Number.parseInt(localStorage.getItem(HOME_VISITOR_COUNT_KEY) || '0', 10);
    const safeCount = Number.isFinite(storedCount) && storedCount > 0 ? storedCount : 0;

    const visitKey = location.key || `${location.pathname}-default`;
    if (countedVisitKeys.has(visitKey)) {
      setVisitorCount(safeCount);
      return;
    }

    const nextCount = safeCount + 1;

    localStorage.setItem(HOME_VISITOR_COUNT_KEY, String(nextCount));
    setVisitorCount(nextCount);
    countedVisitKeys.add(visitKey);
  }, [location.key, location.pathname]);

  return (
    <main className="home-page">
      <section className="hero-card">
        <span className="tag">BMTC</span>
        <h1>Transit Pulse</h1>
        <h2>Real-time Bus Tracking</h2>
        <p>
          Track city buses live with AI-powered crowd detection, route intelligence, and instant ETA updates for smarter daily travel.
        </p>
        <div className="hero-actions">
          <Link className="primary-btn" to="/live-tracking">
            Start Tracking Now
          </Link>
          <button className="secondary-btn" onClick={() => setShowManual(true)}>
            Learn More
          </button>
        </div>
      </section>

      <section className="stats-grid">
        {stats.map((item) => (
          <article key={item.label} className="stat-card">
            <div className="stat-icon">{item.icon}</div>
            <h3>{item.value}</h3>
            <p>{item.label}</p>
          </article>
        ))}
      </section>

      {showManual && (
        <div className="manual-overlay" onClick={() => setShowManual(false)}>
          <div className="manual-modal" onClick={(e) => e.stopPropagation()}>
            <button className="manual-close" onClick={() => setShowManual(false)}>×</button>
            <h2>How to Use Transit Pulse</h2>
            
            <div className="manual-section">
              <h3>🚀 Getting Started</h3>
              <p>1. Click <strong>Start Tracking Now</strong> on the home page to access live bus tracking.</p>
              <p>2. Allow location permission when prompted to show your exact position on the map.</p>
            </div>

            <div className="manual-section">
              <h3>🗺️ Live Tracking Map</h3>
              <p>• <strong>Red marker</strong> = Your exact location</p>
              <p>• Click <strong>"Use My Location"</strong> button to enable live location tracking</p>
              <p>• Click the <strong>target button (◎)</strong> on the right side to center map on your location instantly</p>
            </div>

            <div className="manual-section">
              <h3>🚌 Bus Routes Panel</h3>
              <p>• Shows all live bus routes near you, sorted by distance and arrival time</p>
              <p>• <strong>Current:</strong> Where the bus is right now</p>
              <p>• <strong>Via:</strong> Route path stations</p>
              <p>• <strong>Next Stop:</strong> Exact next bus stop</p>
              <p>• <strong>Every:</strong> Bus frequency (minutes)</p>
              <p>• <strong>Next:</strong> When the next bus arrives (minutes)</p>
              <p>• <strong>Occupancy:</strong> Bus crowd level (%)</p>
            </div>

            <div className="manual-section">
              <h3>🤖 Bus Guru AI Assistant</h3>
              <p>Ask any bus-related question and Bus Guru will help:</p>
              <p>• <strong>"Hebbal to Majestic"</strong> → Shows buses for your trip</p>
              <p>• <strong>"When will bus come to Majestic"</strong> → Shows next arriving buses at that stop</p>
              <p>• <strong>"Nearest bus"</strong> → Finds the closest bus to you</p>
              <p>• <strong>"Crowd on 500A"</strong> → Shows occupancy levels</p>
              <p>• <strong>"Status of 500D"</strong> → Shows if buses are on time or delayed</p>
            </div>

            <div className="manual-section">
              <h3>💡 Tips</h3>
              <p>• Allow location permission for best results</p>
              <p>• Search routes by name, stop, or code in the routes panel</p>
              <p>• Use natural language in Bus Guru - it understands typos and casual speech</p>
              <p>• Green progress bar shows current occupancy level</p>
            </div>

            <button className="manual-close-btn" onClick={() => setShowManual(false)}>Close</button>
          </div>
        </div>
      )}

      <div className="visitor-counter" aria-live="polite">
        <span className="visitor-label">Visitors</span>
        <strong className="visitor-value">{visitorCount}</strong>
      </div>
    </main>
  );
}

export default HomePage;

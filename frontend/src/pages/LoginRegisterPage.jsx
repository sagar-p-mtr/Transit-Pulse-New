import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function LoginRegisterPage() {
  const [mode, setMode] = useState('login');
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      if (mode === 'register') {
        await register(userName, password);
        setMessage('Registration successful. Please login with the same credentials.');
        setMode('login');
      } else {
        await login(userName, password);
        navigate('/live-tracking');
      }
    } catch (error) {
      if (!error.response) {
        setMessage('Cannot reach backend server. Please check API is running and CORS allows this frontend URL.');
      } else {
        setMessage(error.response?.data?.detail || 'Request failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>{mode === 'login' ? 'Login' : 'Register'}</h2>
        <label htmlFor="userName">User Name</label>
        <input
          id="userName"
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
          placeholder="Enter User Name"
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter Password"
          required
        />

        <button type="submit" className="primary-btn" disabled={loading}>
          {loading ? 'Please wait...' : mode === 'login' ? 'Login' : 'Register'}
        </button>

        <button
          type="button"
          className="text-btn"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          {mode === 'login' ? 'New user? Register here' : 'Already registered? Login'}
        </button>

        {message && <p className="auth-message">{message}</p>}
      </form>
    </main>
  );
}

export default LoginRegisterPage;

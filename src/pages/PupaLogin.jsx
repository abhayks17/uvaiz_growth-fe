import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Mail, Lock, Eye, EyeOff, ShieldCheck, ArrowRight } from 'lucide-react';
import '../styles/Login.css';
import '../styles/PupaLogin.css';
import { getHomePathForRole } from '../App';

export default function PupaLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://uvaiz-growth-be.onrender.com/api';
  const isSpectatorCode = email.trim().toUpperCase().startsWith('SPEC-');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user?.role) {
          navigate(getHomePathForRole(user.role), { replace: true });
        }
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    const trimmedIdentifier = email.trim();

    if (!trimmedIdentifier || (!isSpectatorCode && !password.trim())) {
      setError('Please enter your email and password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await axios.post(`${apiBase}/auth/login`, {
        email: isSpectatorCode ? trimmedIdentifier.toUpperCase() : trimmedIdentifier.toLowerCase(),
        password,
      });

      if (res.data?.token && res.data?.user) {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));

        const targetPath = getHomePathForRole(res.data.user.role);
        if (targetPath && targetPath !== '/login') {
          navigate(targetPath, { replace: true });
        } else {
          setError('Access restricted to authorized portal users.');
        }
      } else {
        setError('Invalid server response. Please try again.');
      }
    } catch (err) {
      setError(err.response?.data?.msg || err.response?.data?.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page pupa-login">
      <div className="login-wrapper">
        <div className="login-container">
          {/* Brand Side: pure CSS gradient panel with 4-line title */}


          {/* Form Side */}
          <div className="login-form-side">
            <div className="login-card">
              <div className="form-header">
                <h2>Login</h2>
                <p>Sign in with your credentials</p>
              </div>

              {error && <div className="error-msg">{error}</div>}

              <form onSubmit={handleLogin}>
                <div className="input-field">
                  <label>
                    <Mail size={16} /> Email
                  </label>
                  <input
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                {!isSpectatorCode && (
                  <div className="input-field">
                    <label>
                      <Lock size={16} /> Password
                    </label>
                    <div className="pass-wrap">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="eye-btn"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="login-submit"
                  disabled={loading}
                  style={{
                    background: 'linear-gradient(135deg, #1B4332 0%, #2D6A4F 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  {loading ? 'Authenticating...' : 'Sign In '} <ArrowRight size={18} />
                </button>
              </form>

              <div
                style={{
                  marginTop: '1.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  fontSize: '0.78rem',
                  color: '#6b7280',
                }}
              >
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

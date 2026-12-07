// src/pages/Login.jsx — вход и регистрация через Supabase Auth (пароль проверяет сервер)
import React, { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/AuthProvider';

const inputStyle = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #ddd', boxSizing: 'border-box' };

export default function Login() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const redirectTo = location.state?.from || '/profile';

  if (user) return <Navigate to={redirectTo} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    if (!email || !password) return setMessage('Введите почту и пароль');
    if (mode === 'signup') {
      if (!name.trim()) return setMessage('Введите имя');
      if (password.length < 8) return setMessage('Пароль должен быть не короче 8 символов');
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return setMessage('Неверная почта или пароль');
        navigate(redirectTo, { replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: window.location.origin + '/profile' },
        });
        if (error) return setMessage(error.message);
        if (!data.session) {
          setMessage('Мы отправили письмо для подтверждения почты. Перейдите по ссылке, затем войдите.');
          setMode('login');
        } else {
          navigate(redirectTo, { replace: true });
        }
      }
    } finally {
      setBusy(false);
      setPassword('');
    }
  };

  const handleReset = async () => {
    if (!email) return setMessage('Введите почту, чтобы восстановить пароль');
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/settings' });
    setMessage('Если такой аккаунт есть, мы отправили письмо для сброса пароля.');
  };

  return (
    <div style={{ maxWidth: '400px', margin: '100px auto', padding: '40px', backgroundColor: '#f7f4f0', borderRadius: '16px' }}>
      <h2 style={{ textAlign: 'center', marginBottom: '30px', fontWeight: 'normal' }}>
        {mode === 'login' ? 'Вход в Облик' : 'Регистрация в Облике'}
      </h2>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {mode === 'signup' && (
          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px' }}>Ваше имя</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя Пользователя" style={inputStyle} />
          </div>
        )}

        <div>
          <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px' }}>Электронная почта</label>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="username@gmail.com" style={inputStyle} />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px' }}>Пароль</label>
          <div style={{ position: 'relative' }}>
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Введите пароль"
              style={{ ...inputStyle, padding: '12px 40px 12px 12px' }}
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)}
              style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#888', padding: 0 }}>
              {showPassword ? '🙈' : '👁'}
            </button>
          </div>
        </div>

        {message && <div style={{ fontSize: '14px', color: '#701D22' }}>{message}</div>}

        <button type="submit" disabled={busy} style={{ padding: '15px', backgroundColor: '#701D22', color: '#fff', border: 'none', borderRadius: '30px', cursor: 'pointer', fontSize: '16px', marginTop: '10px', opacity: busy ? 0.6 : 1 }}>
          {busy ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
        </button>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(''); }} style={{ background: 'none', border: 'none', color: '#701D22', cursor: 'pointer', padding: 0 }}>
            {mode === 'login' ? 'Создать аккаунт' : 'Уже есть аккаунт'}
          </button>
          {mode === 'login' && (
            <button type="button" onClick={handleReset} style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer', padding: 0 }}>
              Забыли пароль?
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

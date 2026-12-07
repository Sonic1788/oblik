// src/pages/Settings.jsx — настройки через Supabase Auth.
// Смена пароля и почты требует ввода ТЕКУЩЕГО пароля; смена почты подтверждается письмом.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, verifyPassword } from '../lib/supabase';
import { useAuth, signOut } from '../auth/AuthProvider';

const field = { width: '100%', padding: '12px 15px', borderRadius: '8px', border: '1px solid #E5DED5', backgroundColor: '#fff', fontSize: '15px', outline: 'none', boxSizing: 'border-box' };
const label = { display: 'block', fontSize: '13px', color: '#888', marginBottom: '8px' };

export default function Settings() {
  const { user } = useAuth(); // страница доступна только через RequireAuth
  const currentName = user?.user_metadata?.full_name || '';
  const currentEmail = user?.email || '';

  const [name, setName] = useState(currentName);
  const [email, setEmail] = useState(currentEmail);
  const [notifications, setNotifications] = useState(true);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const emailChanged = email.trim().toLowerCase() !== currentEmail.toLowerCase();
  const needsCurrentPassword = isChangingPassword || emailChanged;

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage('');

    if (isChangingPassword) {
      if (newPassword.length < 8) return setMessage('Новый пароль должен быть не короче 8 символов');
      if (newPassword !== confirmPassword) return setMessage('Пароли не совпадают');
    }
    if (needsCurrentPassword && !currentPassword) return setMessage('Введите текущий пароль');

    setBusy(true);
    try {
      // 1. Повторная проверка текущего пароля на сервере
      if (needsCurrentPassword) {
        const ok = await verifyPassword(currentEmail, currentPassword);
        if (!ok) return setMessage('Текущий пароль неверный');
      }

      // 2. Обновление данных в Supabase Auth
      const updates = {};
      if (name.trim() !== currentName) updates.data = { full_name: name.trim() };
      if (emailChanged) updates.email = email.trim();
      if (isChangingPassword) updates.password = newPassword;
      if (Object.keys(updates).length === 0) return setMessage('Нет изменений');

      const { error } = await supabase.auth.updateUser(updates, {
        emailRedirectTo: window.location.origin + '/settings',
      });
      if (error) return setMessage(error.message);

      setMessage(emailChanged
        ? 'Сохранено. Подтвердите новую почту по ссылке из письма.'
        : 'Данные успешно сохранены!');
      setIsChangingPassword(false);
    } finally {
      setBusy(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  return (
    <div style={{ backgroundColor: '#F8F5F2', minHeight: '100vh', paddingBottom: '60px' }}>
      <div style={{ backgroundColor: '#F6F3EE', padding: '40px 80px', borderBottom: '1px solid #E5DED5' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div>
            <div style={{ fontSize: '12px', color: '#701D22', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '10px' }}>Личное пространство</div>
            <h1 style={{ fontSize: '48px', margin: '0 0 10px 0', fontWeight: 'normal', color: '#302419' }}>Настройки</h1>
            <p style={{ color: '#666', margin: 0 }}>Личные данные и уведомления</p>
          </div>
          <Link to="/create" style={{ padding: '15px 30px', backgroundColor: '#701D22', color: '#fff', textDecoration: 'none', borderRadius: '8px', fontSize: '16px' }}>
            Создать 3D-модель ↗
          </Link>
        </div>
      </div>

      <div style={{ maxWidth: '1200px', margin: '40px auto', padding: '0 20px', display: 'flex', gap: '40px', alignItems: 'flex-start' }}>
        <div style={{ width: '280px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ backgroundColor: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #E5DED5' }}>
            <div style={{ fontSize: '12px', color: '#888', marginBottom: '8px', textTransform: 'uppercase' }}>Ваш профиль</div>
            <div style={{ fontSize: '20px', fontWeight: '600', color: '#302419', marginBottom: '4px' }}>{currentName || 'Без имени'}</div>
            <div style={{ fontSize: '14px', color: '#666' }}>{currentEmail}</div>
          </div>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Link to="/profile" style={{ textDecoration: 'none', color: '#302419', padding: '16px 20px', borderRadius: '8px' }}>Мои проекты</Link>
            <Link to="/favorites" style={{ textDecoration: 'none', color: '#302419', padding: '16px 20px', borderRadius: '8px' }}>Избранное</Link>
            <Link to="/settings" style={{ textDecoration: 'none', color: '#302419', padding: '16px 20px', backgroundColor: '#F5ECEA', borderLeft: '3px solid #701D22', borderRadius: '8px' }}>Настройки</Link>
          </nav>
          <button onClick={signOut} style={{ background: 'none', border: 'none', color: '#666', padding: '10px 20px', cursor: 'pointer', fontSize: '14px', textAlign: 'left' }}>
            Выйти из аккаунта
          </button>
        </div>

        <div style={{ flexGrow: 1 }}>
          <form onSubmit={handleSave} style={{ backgroundColor: '#F6F3EE', padding: '40px', borderRadius: '16px', border: '1px solid #E5DED5' }}>
            <div style={{ display: 'flex', gap: '20px', marginBottom: '30px', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '250px' }}>
                <label style={label}>Ваше имя</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} style={field} />
              </div>
              <div style={{ flex: 1, minWidth: '250px' }}>
                <label style={label}>Электронная почта</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={field} />
              </div>
            </div>

            <div style={{ borderTop: '1px solid #E5DED5', paddingTop: '30px', marginBottom: '30px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: '16px', margin: '0 0 8px 0', fontWeight: '500' }}>🔒 Безопасность</h3>
                <p style={{ fontSize: '13px', color: '#888', margin: 0 }}>Для смены пароля или почты нужен текущий пароль.</p>
              </div>
              <button type="button" onClick={() => setIsChangingPassword(!isChangingPassword)}
                style={{ padding: '10px 20px', borderRadius: '8px', border: '1px solid #E5DED5', backgroundColor: '#fff', color: '#302419', fontSize: '14px', cursor: 'pointer' }}>
                Изменить пароль
              </button>
            </div>

            {needsCurrentPassword && (
              <div style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #E5DED5', display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '30px' }}>
                <div>
                  <label style={label}>Текущий пароль</label>
                  <input type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Введите текущий пароль" style={field} />
                </div>
                {isChangingPassword && (
                  <>
                    <div>
                      <label style={label}>Новый пароль</label>
                      <input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Не короче 8 символов" style={field} />
                    </div>
                    <div>
                      <label style={label}>Повторите пароль</label>
                      <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Повторите новый пароль" style={field} />
                    </div>
                  </>
                )}
              </div>
            )}

            <div style={{ borderTop: '1px solid #E5DED5', paddingTop: '30px', marginBottom: '30px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <input type="checkbox" checked={notifications} onChange={(e) => setNotifications(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: '#701D22' }} />
              <label style={{ fontSize: '14px', color: '#302419' }}>Сообщать о готовности 3D-моделей на почту</label>
            </div>

            {message && <div style={{ marginBottom: '20px', color: '#701D22', fontSize: '14px' }}>{message}</div>}

            <button type="submit" disabled={busy} style={{ padding: '12px 30px', backgroundColor: '#701D22', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '15px', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
              {busy ? 'Сохраняем…' : 'Сохранить изменения'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

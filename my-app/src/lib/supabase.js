// src/lib/supabase.js — единый клиент Supabase для всего сайта
import { createClient } from '@supabase/supabase-js';

// Публичные значения (publishable-ключ можно хранить во фронтенде — доступ ограничен RLS).
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://lzxydkrzoyvfefspomtg.supabase.co';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_KTP45j_lhIqvmVp_80Yw9w_NV-KFa7j';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

// Проверка текущего пароля без смены сессии (повторная аутентификация)
export async function verifyPassword(email, password) {
  const tmp = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: 'oblik-reauth' },
  });
  const { data, error } = await tmp.auth.signInWithPassword({ email, password });
  if (!error) await tmp.auth.signOut({ scope: 'local' }).catch(() => {});
  return !error && !!data?.user;
}

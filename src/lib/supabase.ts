import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// false quando o arquivo .env não foi preenchido (o app mostra um aviso em vez de quebrar)
export const isSupabaseConfigured = Boolean(url && key);

export const supabase = createClient(url || 'https://sem-configuracao.supabase.co', key || 'sem-configuracao', {
  auth: { persistSession: true, autoRefreshToken: true },
});

// O login é por usuário. O Supabase exige e-mail, então o usuário vira um e-mail interno.
export const usernameToEmail = (username: string): string =>
  `${username.trim().toLowerCase()}@reparomaster.app`;

export const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;

// Traduz os erros mais comuns para português
export function friendlyError(error: { message?: string; code?: string } | null | undefined): string {
  const message = error?.message ?? '';
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return 'Sem conexão com a internet. Tente de novo.';
  }
  if (/jwt|not authenticated|invalid refresh token/i.test(message)) {
    return 'Sua sessão expirou. Saia e entre de novo.';
  }
  if (error?.code === '42501') return 'Você não tem permissão para fazer isso.';
  return message || 'Ocorreu um erro. Tente de novo.';
}

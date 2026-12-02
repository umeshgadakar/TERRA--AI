/**
 * Supabase Client Readiness Scaffold.
 *
 * When you are ready to enable Supabase Authentication & Storage:
 * 1. Install `@supabase/supabase-js` in `client/`
 * 2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `client/.env`
 * 3. Replace the stubbed methods below with `createClient(url, anonKey)`
 */

export const supabaseConfig = {
  url: import.meta.env.VITE_SUPABASE_URL || '',
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  isConfigured: Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  ),
};

export function getActiveUserId(): string {
  const key = 'terra_local_user_id';
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const fallback = '00000000-0000-0000-0000-000000000001';
  localStorage.setItem(key, fallback);
  return fallback;
}

import { createClient } from '@supabase/supabase-js';
import { assertSafeSupabaseConfig, isStagingOrPreviewEnv } from './staging-guard.js';
import { createSharedAuthStorage } from './shared-auth-storage.js';

const { url: supabaseUrl, anonKey } = assertSafeSupabaseConfig({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  requireAnonKey: true,
});

const supabaseAnonKey =
  anonKey ||
  (isStagingOrPreviewEnv()
    ? ''
    : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtmeWRzdXVlbGF4YWZmbnRkanhoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI1NDM1NDQsImV4cCI6MjA4ODExOTU0NH0._hb_RTEmoUevs3fjlv3IaZksZo7Ho3AdIdprYA1OaGQ');

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  console.warn('Supabase environment variables are missing from environment, using default configuration.');
}

const isBrowser = typeof window !== 'undefined';

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey,
  isBrowser
    ? {
        auth: {
          storage: createSharedAuthStorage(),
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    : undefined
);

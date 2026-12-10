import { createClient } from '@supabase/supabase-js';
import { demoSupabaseClient, resetDemoDb } from './demoClient';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const forceDemoEnv = String(import.meta.env.VITE_DEMO_MODE || '').toLowerCase() === 'true';

// Ativa Modo Demo automaticamente quando VITE_DEMO_MODE=true OU quando não há credenciais reais (.env)
// Isso permite deploy público seguro (ex: avaliação acadêmica/portfólio) sem expor dados reais da BePilot.
export const isDemoMode = forceDemoEnv || !supabaseUrl || !supabaseAnonKey;

export const supabase = isDemoMode
  ? demoSupabaseClient
  : createClient(supabaseUrl, supabaseAnonKey);

export { resetDemoDb };

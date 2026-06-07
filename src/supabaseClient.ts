import { createClient } from '@supabase/supabase-js';

const anyMeta = import.meta as any;
const SUPABASE_URL = anyMeta.env?.VITE_SUPABASE_URL || 'https://pdmhpbddfvbonsaclgvw.supabase.co';
const SUPABASE_ANON_KEY = anyMeta.env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable_q4kliTASjCYC4xk5TnwFDQ_H0FYNSiR';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

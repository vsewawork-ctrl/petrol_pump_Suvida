import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://pdmhpbddfvbonsaclgvw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_q4kliTASjCYC4xk5TnwFDQ_H0FYNSiR';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function main() {
  const { data, error } = await supabase
    .from('ledger_data')
    .select('*')
    .eq('id', 1)
    .single();

  if (error) {
    console.error(error);
    return;
  }

  console.log('Database row column keys:', Object.keys(data));
  console.log('Database row value details:', {
    id: data.id,
    created_at: data.created_at,
    updated_at: data.updated_at,
  });
}

main().catch(console.error);

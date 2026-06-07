import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';

const SUPABASE_URL = 'https://pdmhpbddfvbonsaclgvw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_q4kliTASjCYC4xk5TnwFDQ_H0FYNSiR';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function main() {
  const { data, error } = await supabase
    .from('ledger_data')
    .select('data')
    .eq('id', 1)
    .single();

  if (error) {
    console.error(error);
    return;
  }

  const raw = data.data;
  fs.writeFileSync('raw_db_full.json', JSON.stringify(raw, null, 2));
  console.log('Successfully wrote raw_db_full.json');
}

main().catch(console.error);

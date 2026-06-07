import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://pdmhpbddfvbonsaclgvw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_q4kliTASjCYC4xk5TnwFDQ_H0FYNSiR';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function main() {
  console.log('Querying all rows in ledger_data...');
  const { data, error } = await supabase
    .from('ledger_data')
    .select('*');

  if (error) {
    console.error('Error fetching ledger_data:', error);
  } else {
    console.log(`Found ${data?.length || 0} rows in ledger_data:`);
    data?.forEach((row) => {
      console.log(`Row ID: ${row.id}`);
      // Log some info about the data field key structures
      if (row.data) {
        console.log(`  Keys in row.data:`, Object.keys(row.data));
      }
    });
  }

  console.log('\nChecking if there are any other accessible tables or schemas...');
  // Let's try to query other tables if they exist, or see what we can do.
}

main().catch(console.error);

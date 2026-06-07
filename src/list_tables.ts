import fetch from 'node-fetch';

const SUPABASE_URL = 'https://pdmhpbddfvbonsaclgvw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_q4kliTASjCYC4xk5TnwFDQ_H0FYNSiR';

async function main() {
  const url = `${SUPABASE_URL}/rest/v1/`;
  const res = await fetch(url, {
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
    }
  });

  if (!res.ok) {
    console.error('Error fetching tables list:', res.status, res.statusText);
    return;
  }

  const json: any = await res.json();
  console.log('PostgREST documentation info:');
  if (json.definitions) {
    console.log('Tables/Definitions found in current database schema:', Object.keys(json.definitions));
  } else {
    console.log('JSON keys:', Object.keys(json));
  }
}

main().catch(console.error);

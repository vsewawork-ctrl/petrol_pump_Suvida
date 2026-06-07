import * as fs from 'fs';

function main() {
  if (!fs.existsSync('raw_db_full.json')) {
    console.log('No raw_db_full.json found');
    return;
  }
  const content = fs.readFileSync('raw_db_full.json', 'utf8');
  const raw = JSON.parse(content);
  
  console.log('Keys in raw:', Object.keys(raw));
  if (raw.postedDays) {
    console.log(`postedDays length: ${raw.postedDays.length}`);
    const sample = raw.postedDays[0];
    console.log('Keys in a postedDay:', Object.keys(sample));
  }
}

main();

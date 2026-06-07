import * as fs from 'fs';

function main() {
  const content = fs.readFileSync('raw_db_full.json', 'utf8');
  const raw = JSON.parse(content);

  console.log('--- SCANNING FOR NOZZLE READINGS ---');
  if (raw.nozzleReadings) {
    console.log('Found raw.nozzleReadings:', Object.keys(raw.nozzleReadings));
    Object.keys(raw.nozzleReadings).forEach((date) => {
      console.log(`Date: ${date}`, raw.nozzleReadings[date]);
    });
  } else {
    console.log('nozzleReadings is missing in root');
  }

  // Check if there are other keys in raw that contain nozzle information
  console.log('\n--- SCANNING OTHER KEYS FOR NOZZLES ---');
  Object.keys(raw).forEach((key) => {
    if (key.toLowerCase().includes('nozzle') || key.toLowerCase().includes('meter') || key.toLowerCase().includes('read')) {
      console.log(`Found key: ${key}`);
    }
  });

  // Let's search inside transaction names or descriptions for any meter readings or nozzles
  if (raw.transactions) {
    const readingsTx = raw.transactions.filter((t: any) => 
      t.name.toLowerCase().includes('meter') || 
      t.name.toLowerCase().includes('nozzle') || 
      t.name.toLowerCase().includes('reading')
    );
    console.log(`Found ${readingsTx.length} transactions with nozzle/meter/reading in name`);
  }
}

main();

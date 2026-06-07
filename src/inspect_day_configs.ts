import * as fs from 'fs';

function main() {
  if (!fs.existsSync('raw_db_full.json')) {
    console.log('No raw_db_full.json');
    return;
  }
  const content = fs.readFileSync('raw_db_full.json', 'utf8');
  const raw = JSON.parse(content);

  console.log('--- INSPECTING DAY CONFIGS KEYS AND VALUES ---');
  if (raw.dayConfigs) {
    const dates = Object.keys(raw.dayConfigs).sort();
    dates.forEach((date) => {
      console.log(`Date: ${date} ->`, raw.dayConfigs[date]);
    });
  } else {
    console.log('dayConfigs is null or empty');
  }
}

main();

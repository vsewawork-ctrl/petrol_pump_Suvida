import * as fs from 'fs';
import * as path from 'path';

function listFiles(dir: string): string[] {
  let results: string[] = [];
  const list = fs.readdirSync(dir);
  list.forEach((file) => {
    // skip node_modules
    if (file === 'node_modules' || file === '.git' || file === '.next' || file === 'dist') return;
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat && stat.isDirectory()) {
      results = results.concat(listFiles(filePath));
    } else {
      results.push(filePath);
    }
  });
  return results;
}

console.log('--- RECURSIVE FILES LIST ---');
const files = listFiles('.');
files.forEach(f => console.log(f));

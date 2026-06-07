import { execSync } from 'child_process';

try {
  const output = execSync('git log -n 5 --oneline', { encoding: 'utf8' });
  console.log('Git Log:');
  console.log(output);
} catch (error: any) {
  console.error('Git log failed:', error.message);
}

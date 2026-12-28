import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const PAUSE_FILE = path.resolve('social_ops/state/PAUSE');
const ENABLE_TASKS = process.argv.includes('--enable-tasks');

if (fs.existsSync(PAUSE_FILE)) {
  fs.unlinkSync(PAUSE_FILE);
  console.log('Removed:', PAUSE_FILE);
} else {
  console.log('PAUSE file was not present.');
}

if (ENABLE_TASKS) {
  const out = execFileSync('powershell', [
    '-NoProfile',
    '-Command',
    `Get-ScheduledTask -TaskName 'Zentech-Social-Wave*' -ErrorAction SilentlyContinue | ForEach-Object { Enable-ScheduledTask -TaskName $_.TaskName | Out-Null; "$($_.TaskName)=Enabled" }`,
  ], { encoding: 'utf8' });
  console.log('Wave tasks enabled:', out.trim() || 'none registered yet (run 3-wave installer after Christmas)');
} else {
  console.log('Note: Scheduled tasks were NOT re-enabled. Pass --enable-tasks once 3-wave tasks are installed.');
}

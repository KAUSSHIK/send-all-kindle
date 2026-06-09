import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const { stdout } = await exec('git', ['ls-files']);
const files = stdout.split('\n').filter(Boolean).filter((file) => !file.startsWith('.git'));
let failed = false;
for (const file of files) {
  const content = await fs.readFile(file, 'utf8');
  if (/\t/.test(content)) {
    console.error(`Tab character found in ${file}`);
    failed = true;
  }
  if (!content.endsWith('\n')) {
    console.error(`Missing trailing newline in ${file}`);
    failed = true;
  }
}
if (failed) process.exit(1);

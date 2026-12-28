import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 16)) throw Error('Folio needs Node.js 22.16+ or 24 LTS.');
console.log('Keep this window open while using Folio. Press Ctrl+C to stop.');
await import('./runtime/folio.mjs');
const url = 'http://localhost:' + (process.env.PORT || 5000);
if (process.platform === 'win32' && process.env.NODE_ENV !== 'production' && !process.env.NO_OPEN) {
  const browser = spawn('explorer.exe', [url], { detached: true, stdio: 'ignore' });
  browser.on('error', () => console.log('Open ' + url + ' in your browser.'));
  browser.unref();
}

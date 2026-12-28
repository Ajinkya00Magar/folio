import { open, run, close, tables, type Data } from './store.ts';
import { need } from './core.ts';
import fs from 'node:fs';
import path from 'node:path';
const restore = process.argv[2];
await open();
try {
  if (restore) {
    const snap = JSON.parse(fs.readFileSync(restore, 'utf8'));
    need(snap.version === 2 && tables.every((k) => Array.isArray(snap.data[k])), 'Unsupported backup.');
    await run(true, (d) => {
      need(!tables.some((k) => d[k].length), 'Restore into an empty database only.');
      for (const k of tables) d[k] = snap.data[k];
    });
    console.log('Restored. Sign in again.');
  } else {
    const data = (await run(false, (d) => d)) as Data;
    data.sessions = [];
    data.requests = [];
    data.mail = [];
    for (const u of data.users) {
      delete u.reset;
      delete u.resetUntil;
    }
    const dir = process.env.BACKUP_DIR || 'backups';
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const out = path.join(dir, 'folio-' + Date.now() + '.json');
    fs.writeFileSync(out, JSON.stringify({ version: 2, at: new Date(), data }), {
      flag: 'wx',
      mode: 0o600,
    });
    console.log('Created private backup', out);
  }
} finally {
  await close();
}

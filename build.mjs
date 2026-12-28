import { build } from 'esbuild';
import fs from 'node:fs';
fs.mkdirSync('public', { recursive: true });
for (const file of [
  'index.html',
  'icon-192.png',
  'icon-512.png',
  'reading-room.jpg',
  'folio.svg',
  'manifest.webmanifest',
  'sw.js',
])
  fs.copyFileSync('web/' + file, 'public/' + file);
if (fs.existsSync('web/seats')) {
  fs.mkdirSync('public/seats', { recursive: true });
  for (const img of fs.readdirSync('web/seats'))
    fs.copyFileSync('web/seats/' + img, 'public/seats/' + img);
}
const buildTag = Date.now().toString(36);
fs.writeFileSync(
  'public/index.html',
  fs
    .readFileSync('web/index.html', 'utf8')
    .replace('/folio.css', '/folio.css?v=' + buildTag)
    .replace('/folio.js', '/folio.js?v=' + buildTag),
);
for (const [pack, file, to] of [
  ['@fontsource-variable/dm-sans', 'dm-sans-latin-wght-normal', 'sans'],
  ['@fontsource/source-serif-4', 'source-serif-4-latin-600-normal', 'serif'],
]) {
  fs.copyFileSync('node_modules/' + pack + '/files/' + file + '.woff2', 'public/' + to + '.woff2');
  fs.copyFileSync('node_modules/' + pack + '/LICENSE', 'public/' + to + '-license.txt');
}
const ui = await build({
  metafile: true,
  entryPoints: ['web/src/main.jsx'],
  bundle: true,
  outfile: 'public/folio.js',
  target: 'es2022',
  minify: true,
  jsx: 'automatic',
  external: ['/*.woff2'],
  legalComments: 'eof',
});
// A portable local starter, with SQLite in Node itself. The source build uses npm ci.
const server = await build({
  metafile: true,
  entryPoints: ['backend/src/server.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: 'runtime/folio.mjs',
  external: ['mongoose'],
  banner: {
    js: "import { createRequire } from 'node:module';const require=createRequire(import.meta.url);",
  },
  legalComments: 'eof',
});
fs.mkdirSync('api', { recursive: true });
fs.copyFileSync('runtime/folio.mjs', 'api/index.mjs');
const packages = new Set();
for (const file of Object.keys({ ...ui.metafile.inputs, ...server.metafile.inputs })) {
  const m = file.match(/^(.+\/node_modules\/|node_modules\/)((?:@[^/]+\/)?[^/]+)/);
  if (m) packages.add(m[1] + m[2]);
}
const licenses = [];
for (const folder of [...packages].sort()) {
  if (!fs.existsSync(folder + '/package.json')) continue;
  const pack = JSON.parse(fs.readFileSync(folder + '/package.json', 'utf8'));
  const file = fs.readdirSync(folder).find((f) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(f));
  licenses.push(
    pack.name +
      ' ' +
      pack.version +
      '  ' +
      pack.license +
      '\n' +
      (file
        ? fs.readFileSync(folder + '/' + file, 'utf8')
        : 'https://www.npmjs.com/package/' + pack.name),
  );
}
fs.writeFileSync(
  'runtime/THIRD-PARTY.txt',
  licenses.join('\n\n--------------------------------------------------\n\n'),
);

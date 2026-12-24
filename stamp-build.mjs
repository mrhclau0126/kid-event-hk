// Stamps a build id into index.html and version.json so open tabs and the installed app
// can tell a newer version is live and reload themselves (see the check in index.html <head>).
// Run before every deploy; auto-push.mjs calls it automatically.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const ASSETS = ['app.js', 'styles.css', 'parser.js', 'events-data.js', 'events-en.js', 'i18n.js'];
const HASH_ONLY = ['places-data.json'];

// Normalise the stamps away so the hash only changes when real content changes.
const strip = (html) =>
  html
    .replace(/<meta name="gokids-build" content="[^"]*">/, '')
    .replace(/(\.\/(?:app\.js|styles\.css|parser\.js|events-data\.js|events-en\.js|i18n\.js))\?v=[\w-]+/g, '$1');

let html = read('index.html');
const hash = crypto.createHash('sha1');
hash.update(strip(html));
for (const f of ASSETS) hash.update(read(f));
for (const f of HASH_ONLY) {
  if (fs.existsSync(path.join(dir, f))) hash.update(read(f));
}
const build = hash.digest('hex').slice(0, 10);

html = html.replace(/<meta name="gokids-build" content="[^"]*">/, `<meta name="gokids-build" content="${build}">`);
for (const f of ASSETS) {
  const esc = f.replace('.', '\\.');
  html = html.replace(new RegExp(`(["']\\./${esc})(?:\\?v=[\\w-]+)?(["'])`, 'g'), `$1?v=${build}$2`);
}
fs.writeFileSync(path.join(dir, 'index.html'), html);
fs.writeFileSync(path.join(dir, 'version.json'), `${JSON.stringify({ build })}\n`);
console.log(`Build stamped: ${build}`);

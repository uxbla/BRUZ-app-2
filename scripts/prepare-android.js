const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'www');
const excluded = new Set(['.git', 'node_modules', 'android', 'www', 'scripts']);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

function copyDir(from, to) {
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (from === root && excluded.has(entry.name)) continue;
    if (entry.name === 'package.json' || entry.name === 'package-lock.json' ||
        entry.name === 'capacitor.config.json') continue;
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
      copyDir(src, dest);
    } else if (entry.isFile()) {
      fs.copyFileSync(src, dest);
    }
  }
}

copyDir(root, out);
if (!fs.existsSync(path.join(out, 'index.html'))) {
  throw new Error('www/index.html topilmadi');
}
console.log('BRUZ web fayllari Android paketiga tayyorlandi.');

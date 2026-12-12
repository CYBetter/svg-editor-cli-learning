const fs = require('fs');
const path = require('path');

function collectTsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

const roots = [
  path.resolve(__dirname, '..', 'packages', 'core'),
  path.resolve(__dirname, '..', 'src', 'domain'),
];
const files = roots.flatMap(collectTsFiles);
const violations = [];

for (const file of files) {
  const content = fs.readFileSync(file, 'utf-8');
  if (/from\s+['"][^'"]*(plugins|host)['"]/.test(content)) {
    violations.push(`Core/domain must not depend on plugins/host: ${file}`);
  }
}

if (violations.length > 0) {
  console.error(violations.join('\n'));
  process.exit(1);
}

console.log(`Isolation check passed (${files.length} core/domain files scanned).`);

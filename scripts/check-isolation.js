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

const repoRoot = path.resolve(__dirname, '..');
const coreFiles = [
  ...collectTsFiles(path.join(repoRoot, 'packages', 'core')),
  ...collectTsFiles(path.join(repoRoot, 'src', 'domain')),
];
const pluginFiles = collectTsFiles(path.join(repoRoot, 'packages', 'plugins'));
const loaderFile = path.join(repoRoot, 'packages', 'host', 'loader.ts');

const violations = [];

for (const file of coreFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  if (/from\s+['"][^'"]*(plugins|host)['"]/.test(content)) {
    violations.push(`Core/domain must not depend on plugins/host: ${file}`);
  }
}

for (const file of pluginFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  if (/from\s+['"][^'"]*\/host(\/|['"])/.test(content)) {
    violations.push(`Plugin must not depend on host: ${file}`);
  }
  if (/from\s+['"][^'"]*\/src\//.test(content)) {
    violations.push(`Plugin must not depend on internal src/ implementation directly: ${file}`);
  }
}

if (fs.existsSync(loaderFile)) {
  const loaderContent = fs.readFileSync(loaderFile, 'utf-8');
  if (/from\s+['"][^'"]*plugins/.test(loaderContent) || /\bswitch\s*\(/.test(loaderContent)) {
    violations.push(`Loader must not hardcode plugin imports or switch branches: ${loaderFile}`);
  }
}

if (violations.length > 0) {
  console.error(violations.join('\n'));
  process.exit(1);
}

console.log(
  `Isolation check passed (${coreFiles.length} core/domain files, ${pluginFiles.length} plugin files, loader verified).`
);

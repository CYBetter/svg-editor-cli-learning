import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { loadPluginsFromConfig } from '../packages/host/loader';
import { PluginRegistry } from '../packages/host/registry';

test('loadPluginsFromConfig loads repo plugins.config.json stub successfully', () => {
  const registry = new PluginRegistry();
  const errors: string[] = [];
  const configPath = path.resolve(__dirname, '..', '..', 'plugins.config.json');

  loadPluginsFromConfig(configPath, registry, (msg) => errors.push(msg));

  assert.deepEqual(errors, []);
  assert.ok(registry.getCommand('stats-stub'), 'stats-stub should be registered via config');
});

test('loadPluginsFromConfig handles invalid JSON config without throwing', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-loader-invalid-'));
  try {
    const configPath = path.join(tmpDir, 'plugins.config.json');
    fs.writeFileSync(configPath, '{ invalid json', 'utf-8');
    const registry = new PluginRegistry();
    const errors: string[] = [];

    loadPluginsFromConfig(configPath, registry, (msg) => errors.push(msg));
    assert.deepEqual(errors, ['error: invalid plugin config']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('loadPluginsFromConfig reports 4 error paths, rolls back failed plugins, and continues', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-loader-errors-'));
  try {
    // 1. no default export (module.exports = null)
    const noDefaultDir = path.join(tmpDir, 'no-default');
    fs.mkdirSync(noDefaultDir);
    fs.writeFileSync(path.join(noDefaultDir, 'index.js'), 'module.exports = null;', 'utf-8');

    // 2. manifest mismatch (declares cmd-a, actually registers cmd-b)
    const mismatchDir = path.join(tmpDir, 'mismatch');
    fs.mkdirSync(mismatchDir);
    fs.writeFileSync(
      path.join(mismatchDir, 'package.json'),
      JSON.stringify({ name: 'mismatch-plugin', main: 'index.js', contributes: { commands: ['cmd-a'] } }),
      'utf-8'
    );
    fs.writeFileSync(
      path.join(mismatchDir, 'index.js'),
      `exports.default = { activate(ctx) { ctx.registerCommand({ name: 'cmd-b', description: '', usage: '', mutatesDocument: false, execute() {} }); } };`,
      'utf-8'
    );

    // 3. activate throws after partial registration
    const boomDir = path.join(tmpDir, 'boom');
    fs.mkdirSync(boomDir);
    fs.writeFileSync(
      path.join(boomDir, 'package.json'),
      JSON.stringify({ name: 'boom-plugin', main: 'index.js', contributes: { commands: ['boom-cmd'] } }),
      'utf-8'
    );
    fs.writeFileSync(
      path.join(boomDir, 'index.js'),
      `exports.default = { activate(ctx) { ctx.registerCommand({ name: 'boom-cmd', description: '', usage: '', mutatesDocument: false, execute() {} }); throw new Error('init failed'); } };`,
      'utf-8'
    );

    // 4. healthy plugin after errors
    const okDir = path.join(tmpDir, 'ok');
    fs.mkdirSync(okDir);
    fs.writeFileSync(
      path.join(okDir, 'package.json'),
      JSON.stringify({ name: 'ok-plugin', main: 'index.js', contributes: { commands: ['ok-cmd'] } }),
      'utf-8'
    );
    fs.writeFileSync(
      path.join(okDir, 'index.js'),
      `exports.default = { activate(ctx) { ctx.registerCommand({ name: 'ok-cmd', description: '', usage: '', mutatesDocument: false, execute() {} }); } };`,
      'utf-8'
    );

    const configPath = path.join(tmpDir, 'plugins.config.json');
    fs.writeFileSync(
      configPath,
      JSON.stringify({
        plugins: [
          { module: './missing-plugin' },
          { module: './no-default' },
          { module: './mismatch' },
          { module: './boom' },
          { module: './ok' },
          { module: './missing-disabled', enabled: false },
        ],
      }),
      'utf-8'
    );

    const registry = new PluginRegistry();
    const errors: string[] = [];
    loadPluginsFromConfig(configPath, registry, (msg) => errors.push(msg));

    assert.equal(errors.length, 4);
    assert.match(errors[0], /^error: plugin not found: \.\/missing-plugin$/);
    assert.match(errors[1], /^error: plugin has no default export: \.\/no-default$/);
    assert.match(errors[2], /^error: plugin manifest mismatch: mismatch-plugin/);
    assert.match(errors[3], /^error: plugin failed to activate: boom-plugin \(init failed\)$/);

    // Failed plugins must be rolled back; healthy plugin must survive
    assert.equal(registry.getCommand('cmd-b'), undefined);
    assert.equal(registry.getCommand('boom-cmd'), undefined);
    assert.ok(registry.getCommand('ok-cmd'), 'healthy plugin after errors should still load');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

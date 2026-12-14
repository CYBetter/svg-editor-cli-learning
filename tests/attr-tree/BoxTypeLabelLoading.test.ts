import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { bootstrapWithPlugins } from '../../packages/host/bootstrap';
import { loadPluginsFromConfig } from '../../packages/host/loader';
import { PluginRegistry } from '../../packages/host/registry';
import plugin from '../../packages/plugins/plugin-attr-tree-stub/box-type-label';

test('real package loads through code and configuration with the same registered decorator', () => {
  // Keep fixture and package on the same Windows drive to test relative resolution.
  const tmp = fs.mkdtempSync(path.join(path.resolve(__dirname, '../../..'), '.box-label-test-'));
  try {
    const packageDir = path.resolve(__dirname, '../../..',
      'packages/plugins/plugin-attr-tree-stub/box-type-label');
    const configPath = path.join(tmp, 'plugins.config.json');
    const relativeModule = './' + path.relative(tmp, packageDir).split(path.sep).join('/');
    fs.writeFileSync(configPath, JSON.stringify({ plugins: [{ module: relativeModule }] }));
    const fromCode = bootstrapWithPlugins([plugin]);
    const fromConfig = new PluginRegistry();
    const errors: string[] = [];
    loadPluginsFromConfig(configPath, fromConfig, message => errors.push(message));
    assert.equal(errors.length, 0, errors.join('\n'));
    assert.deepEqual(fromConfig.getAllDecorators().map(value => value.name),
      fromCode.getAllDecorators().map(value => value.name));
    assert.equal(fromConfig.getAllDecorators().length, 1);

    fs.writeFileSync(configPath, JSON.stringify({ plugins: [{ module: relativeModule, enabled: false }] }));
    const disabled = new PluginRegistry();
    loadPluginsFromConfig(configPath, disabled, message => errors.push(message));
    assert.deepEqual(errors, []);
    assert.deepEqual(disabled.getAllDecorators(), []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

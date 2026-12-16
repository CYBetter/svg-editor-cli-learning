import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';

test('real CLI box attributes load identically by code/config and can be disabled', () => {
  const repo = path.resolve(__dirname, '../../..');
  const tmp = fs.mkdtempSync(path.join(repo, '.box-attributes-cli-'));
  try {
    const fixture = path.join(__dirname, 'fixtures/BoxFixture.js');
    fs.writeFileSync(path.join(tmp, 'index.js'), `exports.default = require(${JSON.stringify(fixture)}).default;`);
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({
      name: 'box-attribute-shape-fixture', main: 'index.js', contributes: { shapes: ['box'] },
    }));
    const plugin = path.join(repo, 'packages/plugins/plugin-attr-tree-stub/box-attributes');
    const main = path.join(repo, 'dist/src/Main.js');
    const input = [
      'init 400 200', 'create box n1', 'create box n2 in n1',
      'set n1 fill #f5a623', 'tree', 'undo', 'tree', 'redo',
      'set n1 label "处理数据 v2"', 'tree', 'undo', 'tree', 'redo', 'tree',
    ].join('\n') + '\n';
    const run = (args: string[]): { stdout: Buffer; stderr: Buffer } => {
      const result = spawnSync(process.execPath, args, { cwd: repo, input, timeout: 15000 });
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stderr.toString());
      return { stdout: result.stdout, stderr: result.stderr };
    };
    const code = (enabled: boolean): ReturnType<typeof run> => run(['-e', `
const { Main } = require(${JSON.stringify(main)});
const plugins = [require(${JSON.stringify(fixture)}).default];
${enabled ? `plugins.push(require(${JSON.stringify(plugin)}).default);` : ''}
Main.runWithPlugins(plugins).catch(error => { console.error(error); process.exitCode = 1; });
`]);
    const config = (enabled: boolean): ReturnType<typeof run> => {
      const configPath = path.join(tmp, 'plugins.config.json');
      fs.writeFileSync(configPath, JSON.stringify({ plugins: [
        { module: './index.js' },
        { module: './' + path.relative(tmp, plugin).split(path.sep).join('/'), enabled },
      ] }));
      return run([main, '--config', configPath]);
    };
    const enabled = code(true);
    assert.deepEqual(config(true), enabled);
    assert.equal(enabled.stderr.toString(), '');
    assert.doesNotMatch(enabled.stdout.toString(), /error:/);
    assert.match(enabled.stdout.toString(), /rect#n1-rect[^\n]*fill=#f5a623/);
    assert.match(enabled.stdout.toString(), /text#n1-label[^\n]*处理数据 v2/);
    assert.match(enabled.stdout.toString(), /text#n2-label[^\n]*开始/);
    const disabled = code(false);
    assert.deepEqual(config(false), disabled);
    assert.equal(disabled.stderr.toString(), 'error: unknown attribute: label\n');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

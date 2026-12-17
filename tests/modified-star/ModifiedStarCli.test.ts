import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';

test('real CLI code/config output agrees through save/edit/undo and disabled output is unchanged', () => {
  const repo = path.resolve(__dirname, '../../..');
  const tmp = fs.mkdtempSync(path.join(repo, '.modified-star-cli-'));
  try {
    const main = path.join(repo, 'dist/src/Main.js');
    const plugin = path.join(repo, 'packages/plugins/plugin-attr-tree-stub/modified-star');
    const file = path.join(tmp, 'saved.svg').split(path.sep).join('/');
    const commands = [
      'init 400 200', 'create g g1', 'create rect r1 0 0 10 10 blue in g1',
      'tree', `save "${file}"`, 'tree', 'set r1 fill red', 'tree',
      'undo', 'tree', 'redo', 'tree', `save "${file}"`, 'tree',
    ].join('\n') + '\n';
    const run = (args: string[]): Buffer => {
      const result = spawnSync(process.execPath, args, { cwd: repo, input: commands, timeout: 15000 });
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stderr.toString());
      assert.equal(result.stderr.toString(), '');
      return result.stdout;
    };
    const code = (enabled: boolean): Buffer => run(['-e', `
const { Main } = require(${JSON.stringify(main)});
Main.runWithPlugins(${enabled ? `[require(${JSON.stringify(plugin)}).default]` : '[]'})
  .catch(error => { console.error(error); process.exitCode = 1; });
`]);
    const config = (enabled: boolean): Buffer => {
      const configPath = path.join(tmp, 'plugins.config.json');
      fs.writeFileSync(configPath, JSON.stringify({ plugins: [{
        module: './' + path.relative(tmp, plugin).split(path.sep).join('/'), enabled,
      }] }));
      return run([main, '--config', configPath]);
    };
    const marked = code(true);
    assert.deepEqual(config(true), marked);
    assert.match(marked.toString(), /svg \(400x200\) \*/);
    assert.match(marked.toString(), /rect#r1[^\n]* \*/);
    const plain = code(false);
    assert.deepEqual(config(false), plain);
    assert.equal(marked.toString().replace(/ \*/g, ''), plain.toString());
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\*/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

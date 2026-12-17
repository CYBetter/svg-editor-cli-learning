import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';

test('real CLI: code/config assembly agree; disabled label preserves undecorated output', () => {
  const repo = path.resolve(__dirname, '../../..');
  const tmp = fs.mkdtempSync(path.join(repo, '.box-label-cli-'));
  try {
    // A fixture provider isolates this plugin from another student's unfinished box package.
    const fixtureEntry = path.join(tmp, 'shape-fixture.js');
    fs.writeFileSync(fixtureEntry, `
exports.default = { activate(ctx) {
  ctx.registerShape({ type: 'box', create(req) {
    function node(id, tagName, attrs, children = [], text) {
      return { id, tagName, isContainer: tagName === 'g',
        getAttribute: name => attrs[name], getChildren: () => children,
        getTextContent: () => text,
        setAttribute() { throw new Error('fixture is read-only'); },
        setTextContent() { throw new Error('fixture is read-only'); } };
    }
    return node(req.id, 'g', { 'data-kind': 'box' }, [
      node(req.id + '-rect', 'rect', { x:'10', y:'20', width:'100', height:'50' }),
      node(req.id + '-label', 'text', { x:'20', y:'45' }, [], 'Title')
    ]);
  } });
} };
`);
    fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({
      name: 'box-cli-test-fixture', main: 'shape-fixture.js', contributes: { shapes: ['box'] },
    }));
    const mainEntry = path.join(repo, 'dist/src/Main.js');
    const labelDir = path.join(repo, 'packages/plugins/plugin-attr-tree-stub/box-type-label');
    const commands = [
      'init 400 200', 'create g wrapper', 'create box outer in wrapper',
      'create box inner in outer', 'tree', 'tree outer',
      'move outer 5 0', 'undo', 'redo', 'tree',
    ].join('\n') + '\n';
    const run = (args: string[]): Buffer => {
      const result = spawnSync(process.execPath, args, {
        cwd: repo, input: commands, timeout: 15000,
      });
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stderr?.toString());
      assert.equal(result.stderr.toString(), '');
      return result.stdout;
    };
    const runCode = (includeLabel: boolean): Buffer => run(['-e', `
const { Main } = require(${JSON.stringify(mainEntry)});
const plugins = [require(${JSON.stringify(fixtureEntry)}).default];
${includeLabel ? `plugins.push(require(${JSON.stringify(labelDir)}).default);` : ''}
Main.runWithPlugins(plugins).catch(error => { console.error(error); process.exitCode = 1; });
`]);
    const runConfig = (enabled: boolean): Buffer => {
      const configPath = path.join(tmp, 'plugins.config.json');
      fs.writeFileSync(configPath, JSON.stringify({ plugins: [
        { module: './shape-fixture.js' },
        { module: './' + path.relative(tmp, labelDir).split(path.sep).join('/'), enabled },
      ] }));
      return run([mainEntry, '--config', configPath]);
    };
    const decorated = runCode(true);
    assert.deepEqual(runConfig(true), decorated);
    assert.match(decorated.toString(), /g#outer \(box\)/);
    assert.match(decorated.toString(), /g#inner \(box\)/);
    assert.doesNotMatch(decorated.toString(), /(?:svg \(400x200\)|g#wrapper|rect#outer-rect) \(box\)/);
    const plain = runCode(false);
    assert.deepEqual(runConfig(false), plain);
    assert.doesNotMatch(plain.toString(), /\(box\)/);
    // The only output difference may be the decorator's exact suffix.
    assert.equal(decorated.toString().replace(/ \(box\)/g, ''), plain.toString());
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

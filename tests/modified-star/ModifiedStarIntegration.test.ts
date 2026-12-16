import test from 'node:test';
import assert from 'node:assert/strict';
import type { PluginModule } from '../../packages/core';
import starPlugin from '../../packages/plugins/plugin-attr-tree-stub/modified-star';
import { bootstrapWithPlugins } from '../../packages/host/bootstrap';
import { EditorSession } from '../../src/application/EditorSession';
import { LoadedDocument } from '../../src/application/LoadedDocument';
import { SvgDocument } from '../../src/domain/SvgDocument';
import { CommandDispatcher } from '../../src/cli/CommandDispatcher';

function setup(plugins: PluginModule[] = [starPlugin]) {
  let failSave = false;
  let failRead = false;
  const registry = bootstrapWithPlugins(plugins);
  const session = new EditorSession(
    { save() { if (failSave) throw new Error('save failed'); } },
    { read(file) {
      if (failRead) throw new Error('read failed');
      return new LoadedDocument(new SvgDocument(200, 100), file, []);
    } }, registry);
  const dispatcher = new CommandDispatcher(registry);
  const run = (line: string): string => dispatcher.parse(line)!.execute(session);
  run('init 400 200');
  return { run, session, failSave: () => { failSave = true; }, failRead: () => { failRead = true; } };
}

test('real host marks every row, saves cleanly, and preserves stars after undo to save', () => {
  const { run } = setup();
  assert.equal(run('tree'), 'svg (400x200)');
  run('create g g1');
  run('create rect r1 0 0 10 10 blue in g1');
  assert.ok(run('tree').split('\n').every(line => line.endsWith(' *')));
  assert.ok(run('tree g1').split('\n').every(line => line.endsWith(' *')));
  run('save test.svg');
  const saved = run('tree');
  assert.doesNotMatch(saved, / \*/);
  run('move r1 5 0');
  run('undo');
  const undone = run('tree');
  assert.equal(undone.replace(/ \*/g, ''), saved);
  assert.ok(undone.split('\n').every(line => line.endsWith(' *')));
  run('redo');
  assert.ok(run('tree').split('\n').every(line => line.endsWith(' *')));
  run('save test.svg');
  assert.doesNotMatch(run('tree'), / \*/);
});

test('failed commands do not mark or clear; successful load and init clear old state', () => {
  const fixture = setup();
  const { run } = fixture;
  run('create rect r1 0 0 10 10 blue');
  run('save test.svg');
  const clean = run('tree');
  assert.throws(() => run('move missing 1 0'), /no such shape/);
  assert.equal(run('tree'), clean);
  run('set r1 fill red');
  const dirty = run('tree');
  fixture.failSave();
  assert.throws(() => run('save test.svg'), /save failed/);
  assert.equal(run('tree'), dirty);
  fixture.failRead();
  assert.throws(() => run('read other.svg'), /read failed/);
  assert.equal(run('tree'), dirty);
  run('init 100 100');
  assert.equal(run('tree'), 'svg (100x100)');

  const loaded = setup();
  loaded.run('create g old');
  loaded.run('read other.svg');
  assert.equal(loaded.run('tree'), 'svg (200x100)');
});

test('other decorators remain independent and renderer uses registration order', () => {
  const other: PluginModule = { activate(ctx) {
    ctx.registerTreeDecorator({ name: 'fixture-label', decorate: node => node.tagName === 'g' ? '(fixture)' : undefined });
  } };
  const forward = setup([other, starPlugin]);
  forward.run('create g g1');
  assert.match(forward.run('tree'), /g#g1 \(fixture\) \*$/);
  const reverse = setup([starPlugin, other]);
  reverse.run('create g g1');
  assert.match(reverse.run('tree'), /g#g1 \* \(fixture\)$/);
  const withoutStar = setup([other]);
  withoutStar.run('create g g1');
  assert.equal(forward.run('tree').replace(/ \*/g, ''), withoutStar.run('tree'));
});

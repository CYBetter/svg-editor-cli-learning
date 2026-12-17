import test from 'node:test';
import assert from 'node:assert/strict';
import type { AttributeHandler, PluginModule } from '../../packages/core';
import { bootstrapWithPlugins } from '../../packages/host/bootstrap';
import plugin from '../../packages/plugins/plugin-attr-tree-stub/box-attributes';
import { EditorSession } from '../../src/application/EditorSession';
import { CommandDispatcher } from '../../src/cli/CommandDispatcher';
import shapeFixture from './fixtures/BoxFixture';

function setup(extra: AttributeHandler[] = []) {
  const extras: PluginModule = { activate(ctx) { extra.forEach(handler => ctx.registerAttributeHandler(handler)); } };
  const registry = bootstrapWithPlugins([shapeFixture, plugin, extras]);
  const session = new EditorSession(undefined, undefined, registry);
  const dispatcher = new CommandDispatcher(registry);
  const run = (line: string): string => dispatcher.parse(line)!.execute(session);
  run('init 400 200');
  run('create box n1');
  const fill = (): string | undefined => session.document.find('n1-rect').getAttribute('fill');
  const label = (): string | undefined => session.documentView!.findById('n1-label')!.getTextContent();
  return { session, run, fill, label };
}

test('real set: fill and label each form one undo unit with one redo', () => {
  const { run, fill, label } = setup();
  run('set n1 fill #f5a623');
  assert.equal(fill(), '#f5a623');
  run('undo');
  assert.equal(fill(), 'blue');
  run('redo');
  assert.equal(fill(), '#f5a623');
  run('set n1 label "处理数据 v2"');
  assert.equal(label(), '处理数据 v2');
  run('undo');
  assert.equal(label(), '开始');
  assert.equal(fill(), '#f5a623');
  run('redo');
  assert.equal(label(), '处理数据 v2');
});

test('real set: no match preserves old whitelist; a rejected command preserves redo', () => {
  const { run, session } = setup();
  run('create rect r1 0 0 10 10 blue');
  run('set r1 fill red');
  run('undo');
  assert.throws(() => run('set r1 label forbidden'), /unknown attribute: label/);
  run('redo');
  assert.equal(session.document.find('r1').getAttribute('fill'), 'red');
  assert.throws(() => run('set n1 unsupported forbidden'), /unknown attribute: unsupported/);
});

test('real set: highest priority wins and tied highest priorities fail without losing history', () => {
  const handler = (name: string, priority: number): AttributeHandler => ({
    name, priority, handles: (id, attr) => id === 'n1' && attr === 'fill',
    apply(_id, _attr, _value, ctx) { ctx!.setShapeAttribute('n1-rect', 'fill', name); },
  });
  const selected = setup([handler('higher', 10)]);
  selected.run('set n1 fill ignored');
  assert.equal(selected.fill(), 'higher');
  selected.run('undo');
  assert.equal(selected.fill(), 'blue');

  const tied = setup([handler('tie', 0)]);
  tied.run('set n1 label changed');
  tied.run('undo');
  assert.throws(() => tied.run('set n1 fill ignored'), /ambiguous attribute handlers/);
  assert.equal(tied.fill(), 'blue');
  tied.run('redo');
  assert.equal(tied.label(), 'changed');
});

test('partial failing handler preserves document identity, dirty state and both history stacks', () => {
  let fail = false;
  const faulty: AttributeHandler = {
    name: 'fault-injection', priority: 10,
    handles: (id, attr) => fail && id === 'n1' && attr === 'fill',
    apply(_id, _attr, _value, ctx) {
      ctx!.setShapeAttribute('n1-rect', 'fill', 'red');
      ctx!.setShapeText('n1-label', 'partial');
      throw new Error('simulated partial failure');
    },
  };
  const { run, session, fill, label } = setup([faulty]);
  run('set n1 label changed');
  run('undo'); // An existing undo entry (create) and redo entry (label).
  const before = session.document;
  const dirty = session.documentView!.dirty;
  const tree = run('tree');
  fail = true;
  assert.throws(() => run('set n1 fill red'), /simulated partial failure/);
  assert.equal(session.document, before);
  assert.equal(session.documentView!.dirty, dirty);
  assert.equal(run('tree'), tree);
  assert.equal(fill(), 'blue');
  assert.equal(label(), '开始');
  run('redo'); // Failed command must not consume the old redo entry.
  assert.equal(label(), 'changed');
  assert.equal(fill(), 'blue'); // No fallback wrote fill to the child or container.
  assert.equal(session.document.find('n1').getAttribute('fill'), undefined);
  run('undo');
  assert.equal(label(), '开始');
  run('undo'); // Original create entry also survives.
  assert.equal(session.document.hasId('n1'), false);
});

test('multiple component writes by a handler commit and undo together', () => {
  const { run, fill, label } = setup([{
    name: 'batch-test',
    handles: (id, attr) => id === 'n1' && attr === 'batch',
    apply(_id, _attr, value, ctx) {
      ctx!.setShapeAttribute('n1-rect', 'fill', value);
      ctx!.setShapeText('n1-label', 'batch');
    },
  }]);
  run('set n1 batch green');
  assert.equal(fill(), 'green');
  assert.equal(label(), 'batch');
  run('undo');
  assert.equal(fill(), 'blue');
  assert.equal(label(), '开始');
  run('redo');
  assert.equal(fill(), 'green');
  assert.equal(label(), 'batch');
});

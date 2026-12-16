import test from 'node:test';
import assert from 'node:assert/strict';
import type { PluginContext, SvgNode, TreeDecorator } from '../../packages/core';
import plugin, { ModifiedStarDecorator } from '../../packages/plugins/plugin-attr-tree-stub/modified-star';

// Pure public-interface fixture; the document-wide indicator must not inspect nodes.
const node = new Proxy({} as SvgNode, {
  get() { assert.fail('document-wide decorator must not read or mutate nodes'); },
});

test('clean by default; querying repeatedly does not change state', () => {
  const star = new ModifiedStarDecorator();
  assert.equal(star.decorate(node), undefined);
  assert.equal(star.decorate(node), undefined);
});

test('edit → save → edit → undo-to-save retains star, then save clears it', () => {
  const star = new ModifiedStarDecorator();
  star.onDocumentEvent({ type: 'node-modified', nodeIds: ['r1'] });
  assert.equal(star.decorate(node), '*');
  star.onDocumentEvent({ type: 'document-saved' });
  assert.equal(star.decorate(node), undefined);
  star.onDocumentEvent({ type: 'node-modified', nodeIds: [] });
  star.onDocumentEvent({ type: 'undo-redo', dirty: false });
  assert.equal(star.decorate(node), '*');
  star.onDocumentEvent({ type: 'document-saved' });
  assert.equal(star.decorate(node), undefined);
});

test('creation marks immediately; load resets state including edits to old document', () => {
  const star = new ModifiedStarDecorator();
  star.onDocumentEvent({ type: 'node-created', nodeIds: ['new-node'] });
  assert.equal(star.decorate(node), '*');
  star.onDocumentEvent({ type: 'document-loaded' });
  assert.equal(star.decorate(node), undefined);
});

test('undo-redo clean event cannot create a star; dirty event can', () => {
  const star = new ModifiedStarDecorator();
  star.onDocumentEvent({ type: 'undo-redo', dirty: false });
  assert.equal(star.decorate(node), undefined);
  star.onDocumentEvent({ type: 'undo-redo', dirty: true });
  assert.equal(star.decorate(node), '*');
  star.onDocumentEvent({ type: 'undo-redo', dirty: false });
  assert.equal(star.decorate(node), '*');
});

test('separate instances never share save or edit state', () => {
  const first = new ModifiedStarDecorator();
  const second = new ModifiedStarDecorator();
  first.onDocumentEvent({ type: 'node-created', nodeIds: [] });
  assert.equal(first.decorate(node), '*');
  assert.equal(second.decorate(node), undefined);
  second.onDocumentEvent({ type: 'document-saved' });
  assert.equal(first.decorate(node), '*');
});

test('activation creates independent class instances and registers only the declared decorator', () => {
  const instances: TreeDecorator[] = [];
  const unexpected = (): never => assert.fail('unexpected registration');
  const ctx: PluginContext = {
    options: {}, registerTreeDecorator: decorator => instances.push(decorator),
    registerShape: unexpected, registerCommand: unexpected, registerAttributeHandler: unexpected,
  };
  plugin.activate(ctx);
  plugin.activate(ctx);
  assert.deepEqual(instances.map(value => value.name), ['modified-star', 'modified-star']);
  assert.notEqual(instances[0], instances[1]);
  instances[0].onDocumentEvent!({ type: 'node-modified', nodeIds: [] });
  assert.equal(instances[1].decorate(node), undefined);
});

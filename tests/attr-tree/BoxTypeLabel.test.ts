import test from 'node:test';
import assert from 'node:assert/strict';
import type { PluginContext, SvgNode, TreeDecorator } from '../../packages/core';
import plugin, { BoxTypeLabelDecorator } from '../../packages/plugins/plugin-attr-tree-stub/box-type-label';

// Public-interface fixture only: no dependency on the shape plugin or internal model.
function node(tagName: string, isContainer: boolean, kind?: string): SvgNode {
  return {
    id: 'fixture', tagName, isContainer,
    getAttribute(name) { return name === 'data-kind' ? kind : undefined; },
    setAttribute() { assert.fail('decoration must not mutate attributes'); },
    getTextContent() { return undefined; },
    setTextContent() { assert.fail('decoration must not mutate text'); },
    getChildren() { assert.fail('decoration must not traverse children'); },
  };
}

test('box container receives the exact suffix without modifying or traversing it', () => {
  const decorator = new BoxTypeLabelDecorator();
  const box = Object.freeze(node('g', true, 'box'));
  assert.equal(decorator.decorate(box), '(box)');
  assert.equal(decorator.decorate(box), '(box)');
});

test('ordinary SVG nodes and misleading markers do not receive a box label', () => {
  const decorator = new BoxTypeLabelDecorator();
  for (const ordinary of [
    node('g', true), node('rect', false), node('svg', true),
    node('g', true, 'diamond'), node('g', true, 'Box'),
    node('rect', false, 'box'), node('g', false, 'box'), node('svg', true, 'box'),
  ]) {
    assert.equal(decorator.decorate(ordinary), undefined);
  }
});

test('nested box rows are independent and the current marker is read on every call', () => {
  const decorator = new BoxTypeLabelDecorator();
  const attributes = new Map([['data-kind', 'box']]);
  const outer = { ...node('g', true), getAttribute: (name: string) => attributes.get(name) };
  const inner = node('g', true, 'box');
  assert.equal(decorator.decorate(outer), '(box)');
  assert.equal(decorator.decorate(inner), '(box)');
  attributes.delete('data-kind');
  assert.equal(decorator.decorate(outer), undefined);
  assert.equal(decorator.decorate(inner), '(box)');
});

test('activation registers only its decorator and creates a fresh instance each time', () => {
  const registered: TreeDecorator[] = [];
  const ctx: PluginContext = {
    options: {},
    registerTreeDecorator(value) { registered.push(value); },
    registerShape() { assert.fail('unexpected shape registration'); },
    registerCommand() { assert.fail('unexpected command registration'); },
    registerAttributeHandler() { assert.fail('unexpected attribute registration'); },
  };
  plugin.activate(ctx);
  plugin.activate(ctx);
  assert.deepEqual(registered.map(value => value.name), ['box-type-label', 'box-type-label']);
  assert.notEqual(registered[0], registered[1]);
});

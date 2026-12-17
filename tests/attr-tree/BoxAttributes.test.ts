import test from 'node:test';
import assert from 'node:assert/strict';
import type { AttributeHandler, AttributeMutationContext, PluginContext, SvgNode } from '../../packages/core';
import plugin, { BoxAttributeHandler } from '../../packages/plugins/plugin-attr-tree-stub/box-attributes';
import { documentOf, FixtureNode, makeBox } from './fixtures/BoxFixture';

function context(...roots: SvgNode[]): { ctx: AttributeMutationContext; writes: string[] } {
  const document = documentOf(...roots);
  const writes: string[] = [];
  return {
    writes,
    ctx: {
      document, getShape: id => document.findById(id),
      setShapeAttribute(id, attr, value) {
        writes.push(`${id}.${attr}`);
        document.findById(id)!.setAttribute(attr, value);
      },
      setShapeText(id, value) {
        writes.push(`${id}.text`);
        document.findById(id)!.setTextContent(value);
      },
    },
  };
}

test('handles is a pure type/attribute query and declines defaults and unrelated targets', () => {
  const { ctx, writes } = context(makeBox(), new FixtureNode('r1', 'rect', false),
    new FixtureNode('g1', 'g', true));
  const fill = new BoxAttributeHandler('fill');
  assert.equal(fill.handles('n1', 'fill', ctx.document), true);
  for (const [id, attr] of [['n1', 'label'], ['r1', 'fill'], ['g1', 'fill'], ['absent', 'fill']]) {
    assert.equal(fill.handles(id, attr, ctx.document), false);
  }
  assert.equal(fill.handles('n1', 'fill'), false);
  assert.deepEqual(writes, []);
});

test('fill and label use controlled writes on the correct direct components only', () => {
  const { ctx, writes } = context(makeBox(), makeBox('other'));
  new BoxAttributeHandler('fill').apply('n1', 'fill', '#f5a623', ctx);
  new BoxAttributeHandler('label').apply('n1', 'label', '处理数据 v2', ctx);
  new BoxAttributeHandler('label').apply('n1', 'label', '', ctx);
  assert.deepEqual(writes, ['n1-rect.fill', 'n1-label.text', 'n1-label.text']);
  assert.equal(ctx.getShape('n1-rect')!.getAttribute('fill'), '#f5a623');
  assert.equal(ctx.getShape('n1-label')!.getTextContent(), '');
  assert.equal(ctx.getShape('other-rect')!.getAttribute('fill'), 'blue');
  assert.equal(ctx.getShape('n1')!.getAttribute('fill'), undefined);
});

test('missing, duplicate, wrong-type and nested impostor components fail before writing', () => {
  const rect = (): FixtureNode => new FixtureNode('n1-rect', 'rect', false);
  const label = (): FixtureNode => new FixtureNode('n1-label', 'text', false);
  for (const children of [
    [rect()], [label()], [rect(), rect(), label()],
    [rect(), new FixtureNode('n1-label', 'circle', false)],
    [new FixtureNode('nested', 'g', true, {}, [rect()]), label()],
    [new FixtureNode('n1-rect', 'rect', true), label()],
  ]) {
    const { ctx, writes } = context(new FixtureNode('n1', 'g', true, { 'data-kind': 'box' }, children));
    assert.throws(() => new BoxAttributeHandler('fill').apply('n1', 'fill', 'red', ctx),
      /invalid box structure/);
    assert.deepEqual(writes, []);
  }
});

test('an unrelated globally matching id cannot stand in for a missing direct component', () => {
  const { ctx, writes } = context(
    new FixtureNode('n1', 'g', true, { 'data-kind': 'box' }),
    new FixtureNode('n1-rect', 'rect', false), new FixtureNode('n1-label', 'text', false));
  assert.throws(() => new BoxAttributeHandler('label').apply('n1', 'label', 'bad', ctx),
    /invalid box structure/);
  assert.deepEqual(writes, []);
});

test('direct misuse is rejected and context failures propagate to the host transaction', () => {
  const handler = new BoxAttributeHandler('fill');
  const { ctx } = context(makeBox());
  assert.throws(() => handler.apply('n1', 'fill', 'red'), /requires a mutation context/);
  assert.throws(() => handler.apply('n1', 'label', 'bad', ctx), /unsupported box attribute/);
  assert.throws(() => handler.apply('missing', 'fill', 'red', ctx), /not a box/);
  assert.throws(() => handler.apply('n1', 'fill', 'red', {
    ...ctx, setShapeAttribute() { throw new Error('host write failed'); },
  }), /host write failed/);
});

test('activation independently registers the two declared handlers with fresh instances', () => {
  const handlers: AttributeHandler[] = [];
  const unexpected = (): never => assert.fail('unexpected registration');
  const ctx: PluginContext = {
    options: {}, registerAttributeHandler: handler => handlers.push(handler),
    registerShape: unexpected, registerCommand: unexpected, registerTreeDecorator: unexpected,
  };
  plugin.activate(ctx);
  plugin.activate(ctx);
  assert.deepEqual(handlers.map(handler => handler.name), ['box-fill', 'box-label', 'box-fill', 'box-label']);
  assert.notEqual(handlers[0], handlers[2]);
});

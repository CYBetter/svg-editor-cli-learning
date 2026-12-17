import test from 'node:test';
import assert from 'node:assert/strict';
import { bootstrapWithPlugins } from '../packages/host/bootstrap';
import shapesPlugin from '../packages/plugins/plugin-shapes-stub';
import { ShapeFactory } from '../src/domain/ShapeFactory';

const TYPES = ['g', 'rect', 'circle', 'ellipse', 'line', 'text', 'box'];

test('plugin-shapes 注册全部 7 个 ShapeProvider', () => {
  const registry = bootstrapWithPlugins([shapesPlugin]);
  for (const type of TYPES) {
    assert.ok(registry.getShape(type), `缺少 provider: ${type}`);
  }
});

test('rect provider 解析几何与可选 fill', () => {
  const registry = bootstrapWithPlugins([shapesPlugin]);
  const provider = registry.getShape('rect');
  assert.ok(provider);
  const node = provider.create({ id: 'r1', type: 'rect', args: ['10', '20', '100', '50', '#eee'] });
  assert.equal(node.tagName, 'rect');
  assert.equal(node.getAttribute('x'), '10');
  assert.equal(node.getAttribute('width'), '100');
  assert.equal(node.getAttribute('fill'), '#eee');
});

test('circle provider 解析 cx/cy/r', () => {
  const registry = bootstrapWithPlugins([shapesPlugin]);
  const node = registry.getShape('circle')!.create({ id: 'c1', type: 'circle', args: ['100', '100', '20', 'red'] });
  assert.equal(node.tagName, 'circle');
  assert.equal(node.getAttribute('cx'), '100');
  assert.equal(node.getAttribute('r'), '20');
  assert.equal(node.getAttribute('fill'), 'red');
});

test('text provider 保存文本内容', () => {
  const registry = bootstrapWithPlugins([shapesPlugin]);
  const node = registry.getShape('text')!.create({ id: 't1', type: 'text', args: ['20', '40', 'hi'] });
  assert.equal(node.getAttribute('x'), '20');
  assert.equal(node.getTextContent(), 'hi');
});

test('box provider 生成 g(data-kind=box)+rect+text 复合结构', () => {
  const registry = bootstrapWithPlugins([shapesPlugin]);
  const provider = registry.getShape('box');
  assert.ok(provider);
  const node = provider.create({ id: 'n1', type: 'box', args: ['120', '100', '160', '60', '开始'] });
  assert.equal(node.tagName, 'g');
  assert.equal(node.getAttribute('data-kind'), 'box');
  const children = node.getChildren();
  assert.equal(children.length, 2);
  assert.equal(children[0].id, 'n1-rect');
  assert.equal(children[0].tagName, 'rect');
  assert.equal(children[0].getAttribute('x'), '120');
  assert.equal(children[0].getAttribute('height'), '60');
  assert.equal(children[1].id, 'n1-label');
  assert.equal(children[1].tagName, 'text');
  assert.equal(children[1].getTextContent(), '开始');
  assert.equal(provider.allowUngroup ? provider.allowUngroup(node) : true, false);
  assert.equal(provider.matches ? provider.matches(node) : false, true);
});

test('box provider 经 ShapeFactory(registry) 物化为内部 Shape 树', () => {
  const registry = bootstrapWithPlugins([shapesPlugin]);
  const factory = new ShapeFactory(registry);
  const shape = factory.create('box', 'n1', ['120', '100', '160', '60', '开始']);
  const children = shape.getChildren();
  assert.equal(children.length, 2);
  assert.ok(children[0].label.startsWith('rect#n1-rect'));
  assert.ok(children[1].label.startsWith('text#n1-label'));
});

test('各 provider 对非法参数报错', () => {
  const registry = bootstrapWithPlugins([shapesPlugin]);
  assert.throws(() => registry.getShape('rect')!.create({ id: 'r1', type: 'rect', args: ['1', '2', '3'] }), /usage: create rect/);
  assert.throws(() => registry.getShape('box')!.create({ id: 'n1', type: 'box', args: ['1', '2', '3', '4'] }), /usage: create box/);
});

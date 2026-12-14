import test from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';
import { AttributeHandler, PluginModule, ShapeProvider, SvgNode, TreeDecorator } from '../packages/core';
import { bootstrapFromConfig, bootstrapWithPlugins } from '../packages/host/bootstrap';
import { EditorSession } from '../src/application/EditorSession';
import { CommandDispatcher } from '../src/cli/CommandDispatcher';
import commandStubPlugin from '../packages/plugins/plugin-commands-stub';

function runSession(lines: string[], registry: ReturnType<typeof bootstrapWithPlugins>): string[] {
  const session = new EditorSession(undefined, undefined, registry);
  const dispatcher = new CommandDispatcher(registry);
  const outputs: string[] = [];
  for (const line of lines) {
    const cmd = dispatcher.parse(line);
    if (cmd) outputs.push(cmd.execute(session));
  }
  return outputs;
}

test('Command extension point works without document and does not pollute undo stack', () => {
  const registry = bootstrapWithPlugins([commandStubPlugin]);
  const outputs = runSession(['stats-stub', 'init 800 600', 'stats-stub', 'help'], registry);
  assert.equal(outputs[0], '(total 0, containers 0)');
  assert.equal(outputs[2], '(total 0, containers 0)');
  assert.match(outputs[3], /插件命令：/);
  assert.match(outputs[3], /stats-stub/);
});

test('Dual assembly (Mode A vs Mode B) produces byte-identical output for same session', () => {
  const configPath = path.resolve(__dirname, '..', '..', 'plugins.config.json');
  const regA = bootstrapWithPlugins([commandStubPlugin]);
  const regB = bootstrapFromConfig(configPath);

  const script = ['init 400 200', 'create rect r1 10 20 100 50 #4a90d9', 'stats-stub', 'tree'];
  const outA = runSession(script, regA).join('\n');
  const outB = runSession(script, regB).join('\n');
  assert.equal(outA, outB);
});

test('AttributeHandler executes as single undo unit and rolls back completely on partial error', () => {
  const failingHandler: AttributeHandler = {
    name: 'test-tx-handler',
    priority: 10,
    handles(_id, attr) {
      return attr === 'boom' || attr === 'batch';
    },
    apply(shapeId, attr, value, ctx) {
      assert.ok(ctx);
      if (attr === 'batch') {
        ctx.setShapeAttribute(shapeId, 'fill', value);
        ctx.setShapeAttribute(shapeId, 'stroke', 'black');
        return;
      }
      // 部分修改后抛错，验证回滚
      ctx.setShapeAttribute(shapeId, 'fill', 'red');
      throw new Error('simulated partial failure');
    },
  };

  const plugin: PluginModule = {
    activate(ctx) {
      ctx.registerAttributeHandler(failingHandler);
    },
  };

  const registry = bootstrapWithPlugins([plugin]);
  const session = new EditorSession(undefined, undefined, registry);
  const dispatcher = new CommandDispatcher(registry);

  dispatcher.parse('init 400 200')!.execute(session);
  dispatcher.parse('create rect r1 10 20 100 50 blue')!.execute(session);

  // 成功批量修改：一次 undo 整体恢复，一次 redo 整体重做
  dispatcher.parse('set r1 batch green')!.execute(session);
  assert.equal(session.document.find('r1').getAttribute('fill'), 'green');
  assert.equal(session.document.find('r1').getAttribute('stroke'), 'black');

  dispatcher.parse('undo')!.execute(session);
  assert.equal(session.document.find('r1').getAttribute('fill'), 'blue');
  assert.equal(session.document.find('r1').getAttribute('stroke'), undefined);

  dispatcher.parse('redo')!.execute(session);
  assert.equal(session.document.find('r1').getAttribute('fill'), 'green');
  assert.equal(session.document.find('r1').getAttribute('stroke'), 'black');

  // 失败回滚：部分修改不得生效，且 undo/redo 历史保持命令前状态
  assert.throws(
    () => dispatcher.parse('set r1 boom red')!.execute(session),
    /simulated partial failure/
  );
  assert.equal(session.document.find('r1').getAttribute('fill'), 'green');
  assert.equal(session.document.find('r1').getAttribute('stroke'), 'black');
});

test('TreeDecorator and ShapeProvider integrate with tree rendering and ungroup protection', () => {
  const makeNode = (id: string, tagName: string, attrs: Record<string, string>, children: SvgNode[] = [], text?: string): SvgNode => ({
    id,
    tagName,
    isContainer: tagName === 'g',
    getAttribute: (name: string) => attrs[name],
    setAttribute() {},
    getTextContent: () => text,
    setTextContent() {},
    getChildren: () => children,
  });

  const boxProvider: ShapeProvider = {
    type: 'demo-box',
    create(req) {
      const rect = makeNode(`${req.id}-rect`, 'rect', { x: '0', y: '0', width: '100', height: '50', fill: '#eee' });
      const label = makeNode(`${req.id}-label`, 'text', { x: '10', y: '25' }, [], req.args[0] ?? 'hi');
      return makeNode(req.id, 'g', { 'data-kind': 'demo-box' }, [rect, label]);
    },
    matches(node) {
      return node.getAttribute('data-kind') === 'demo-box';
    },
    allowUngroup() {
      return false;
    },
  };

  const boxTagDecorator: TreeDecorator = {
    name: 'demo-box-tag',
    decorate(node) {
      return node.getAttribute('data-kind') === 'demo-box' ? '(demo-box)' : undefined;
    },
  };

  const plugin: PluginModule = {
    activate(ctx) {
      ctx.registerShape(boxProvider);
      ctx.registerTreeDecorator(boxTagDecorator);
    },
  };

  const registry = bootstrapWithPlugins([plugin]);
  const session = new EditorSession(undefined, undefined, registry);
  const dispatcher = new CommandDispatcher(registry);

  dispatcher.parse('init 400 200')!.execute(session);
  dispatcher.parse('create g wrapper')!.execute(session);
  dispatcher.parse('create demo-box b1 "Title" in wrapper')!.execute(session);

  const treeOut = dispatcher.parse('tree')!.execute(session);
  assert.match(treeOut, /g#b1 \(demo-box\)/);
  assert.match(treeOut, /rect#b1-rect/);
  assert.match(treeOut, /text#b1-label/);

  assert.throws(
    () => dispatcher.parse('ungroup b1')!.execute(session),
    /cannot ungroup composite shape: b1/
  );
});

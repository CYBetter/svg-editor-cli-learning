import test from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'path';
import { bootstrapFromConfig, bootstrapWithPlugins } from '../packages/host/bootstrap';
import { EditorSession } from '../src/application/EditorSession';
import { CommandDispatcher } from '../src/cli/CommandDispatcher';
import statsPlugin from '../packages/plugins/plugin-command-stats';

type Registry = ReturnType<typeof bootstrapWithPlugins>;

function runSession(lines: string[], registry: Registry): string[] {
  const session = new EditorSession(undefined, undefined, registry);
  const dispatcher = new CommandDispatcher(registry);
  const outputs: string[] = [];
  for (const line of lines) {
    const command = dispatcher.parse(line);
    if (command) outputs.push(command.execute(session));
  }
  return outputs;
}

const SCRIPT = [
  'init 800 600',
  'create rect r1 10 20 30 40',
  'create circle c1 50 50 10',
  'create g g1',
  'create rect r2 0 0 5 5 in g1',
  'stats',
];

test('stats is dispatched through the kernel and counts the session document', () => {
  const outputs = runSession(SCRIPT, bootstrapWithPlugins([statsPlugin]));
  assert.equal(outputs[outputs.length - 1], 'rect: 2  circle: 1  (total 3, containers 1)');
});

test('stats appears in help only when the plugin is loaded', () => {
  const loaded = runSession(['init', 'help'], bootstrapWithPlugins([statsPlugin])).join('\n');
  assert.match(loaded, /插件命令：/);
  assert.match(loaded, /\n\s+stats\s+统计叶子图形数量与容器数量/);

  const bare = runSession(['init', 'help'], bootstrapWithPlugins([])).join('\n');
  assert.doesNotMatch(bare, /插件命令：/);
  assert.doesNotMatch(bare, /\bstats\b/);
});

test('stats is an unknown command without the plugin and never enters the undo stack', () => {
  assert.throws(
    () => new CommandDispatcher(bootstrapWithPlugins([])).parse('stats'),
    /unknown command: stats/
  );

  const registry = bootstrapWithPlugins([statsPlugin]);
  const session = new EditorSession(undefined, undefined, registry);
  const dispatcher = new CommandDispatcher(registry);
  dispatcher.parse('init 800 600')!.execute(session);
  dispatcher.parse('create rect r1 0 0 10 10')!.execute(session);
  dispatcher.parse('stats')!.execute(session);
  assert.equal(session.document.hasId('r1'), true);
  // stats 没有进入 undo 栈：一次 undo 撤销的是上一条 create。
  dispatcher.parse('undo')!.execute(session);
  assert.equal(session.document.hasId('r1'), false);
});

test('stats reports an error line through the CLI when there is no document', () => {
  const session = new EditorSession(undefined, undefined, bootstrapWithPlugins([statsPlugin]));
  const dispatcher = new CommandDispatcher(bootstrapWithPlugins([statsPlugin]));
  assert.throws(() => dispatcher.parse('stats')!.execute(session), /no document/);
});

test('stats output is byte-identical under code assembly and config assembly', () => {
  const configPath = path.resolve(__dirname, '..', '..', 'plugins.config.json');
  const outA = runSession(SCRIPT, bootstrapWithPlugins([statsPlugin])).join('\n');
  const outB = runSession(SCRIPT, bootstrapFromConfig(configPath)).join('\n');
  assert.equal(outA, outB);
  assert.match(outA, /rect: 2  circle: 1  \(total 3, containers 1\)/);
});

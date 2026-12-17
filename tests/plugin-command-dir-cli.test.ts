import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { bootstrapFromConfig, bootstrapWithPlugins } from '../packages/host/bootstrap';
import { EditorSession } from '../src/application/EditorSession';
import { CommandDispatcher } from '../src/cli/CommandDispatcher';
import dirPlugin from '../packages/plugins/plugin-command-dir';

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

/** 宿主用 process.cwd() 作为 ctx.cwd；测试切换到固定的临时工作目录。 */
function withCwd<T>(cwd: string, action: () => T): T {
  const previous = process.cwd();
  process.chdir(cwd);
  try {
    return action();
  } finally {
    process.chdir(previous);
  }
}

function fixedWorkdir(): string {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-dir-cli-'));
  fs.mkdirSync(path.join(tmpDir, 'docs'));
  fs.writeFileSync(path.join(tmpDir, 'demo.svg'), '<svg/>', 'utf-8');
  fs.writeFileSync(path.join(tmpDir, 'package.json'), '{}', 'utf-8');
  return tmpDir;
}

const EXPECTED = ['[DIR]  docs', '[FILE]  demo.svg', '[FILE]  package.json'].join('\n');

test('dir works in the CLI before init/read: its cwd comes from the process, not the document', () => {
  const tmpDir = fixedWorkdir();
  try {
    const outputs = withCwd(tmpDir, () => runSession(['dir'], bootstrapWithPlugins([dirPlugin])));
    assert.deepEqual(outputs, [EXPECTED]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('dir output is byte-identical under code assembly and config assembly', () => {
  const tmpDir = fixedWorkdir();
  const configPath = path.resolve(__dirname, '..', '..', 'plugins.config.json');
  try {
    const outA = withCwd(tmpDir, () => runSession(['dir'], bootstrapWithPlugins([dirPlugin]))).join('\n');
    const outB = withCwd(tmpDir, () => runSession(['dir'], bootstrapFromConfig(configPath))).join('\n');
    assert.equal(outA, outB);
    assert.equal(outA, EXPECTED);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('dir appears in help only when loaded and is unknown without the plugin', () => {
  const loaded = runSession(['init', 'help'], bootstrapWithPlugins([dirPlugin])).join('\n');
  assert.match(loaded, /插件命令：/);
  assert.match(loaded, /\n\s+dir\s+列出当前工作目录的直接子项/);

  const bare = runSession(['init', 'help'], bootstrapWithPlugins([])).join('\n');
  assert.doesNotMatch(bare, /插件命令：/);

  assert.throws(
    () => new CommandDispatcher(bootstrapWithPlugins([])).parse('dir'),
    /unknown command: dir/
  );
});

test('dir leaves the document, its dirty state and the undo history untouched', () => {
  const tmpDir = fixedWorkdir();
  const registry = bootstrapWithPlugins([dirPlugin]);
  const session = new EditorSession(undefined, undefined, registry);
  const dispatcher = new CommandDispatcher(registry);
  try {
    dispatcher.parse('init 800 600')!.execute(session);
    dispatcher.parse('create rect r1 0 0 10 10')!.execute(session);
    const before = session.documentView?.dirty;
    withCwd(tmpDir, () => dispatcher.parse('dir')!.execute(session));
    assert.equal(session.document.hasId('r1'), true);
    assert.equal(session.documentView?.dirty, before);
    // 一次 undo 撤销的是上一条 create：dir 没有进入 undo 栈。
    dispatcher.parse('undo')!.execute(session);
    assert.equal(session.document.hasId('r1'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('dir does not impose the Phase-1 document undo boundary', () => {
  const tmpDir = fixedWorkdir();
  try {
    const registry = bootstrapWithPlugins([dirPlugin]);
    const session = new EditorSession(undefined, undefined, registry);
    const dispatcher = new CommandDispatcher(registry);
    withCwd(tmpDir, () => dispatcher.parse('dir')!.execute(session));
    // dir 之后 init 仍然正常；init 的 io 边界只由 init 自己触发。
    dispatcher.parse('init 400 300')!.execute(session);
    assert.throws(() => dispatcher.parse('undo')!.execute(session), /undo not allowed after io command/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

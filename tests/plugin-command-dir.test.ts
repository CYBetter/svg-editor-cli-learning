import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { bootstrapWithPlugins } from '../packages/host/bootstrap';
import { loadPluginsFromConfig } from '../packages/host/loader';
import { PluginRegistry } from '../packages/host/registry';
import dirPlugin from '../packages/plugins/plugin-command-dir';
import { DirCommand } from '../packages/plugins/plugin-command-dir/DirCommand';
import { DirectoryEntry } from '../packages/plugins/plugin-command-dir/DirectoryEntry';
import { NodeFileSystemDirectoryReader } from '../packages/plugins/plugin-command-dir/NodeFileSystemDirectoryReader';
import { FakeDirectoryReader } from './support/FakeDirectoryReader';
import { RecordingCommandContext } from './support/RecordingCommandContext';

const MIXED_ENTRIES: readonly DirectoryEntry[] = [
  new DirectoryEntry('package.json', 'file'),
  new DirectoryEntry('plugins', 'directory'),
  new DirectoryEntry('.hidden', 'file'),
  new DirectoryEntry('docs', 'directory'),
  new DirectoryEntry('demo.svg', 'file'),
];

const MIXED_OUTPUT = [
  '[DIR]  docs',
  '[DIR]  plugins',
  '[FILE]  .hidden',
  '[FILE]  demo.svg',
  '[FILE]  package.json',
];

function runDir(reader: FakeDirectoryReader, cwd: string, args: string[] = []): RecordingCommandContext {
  const ctx = new RecordingCommandContext(cwd);
  new DirCommand(reader).execute(args, ctx);
  return ctx;
}

test('dir lists directories first then files in ascending order, including hidden entries', () => {
  const reader = new FakeDirectoryReader().setEntries('/work', MIXED_ENTRIES);
  const ctx = runDir(reader, '/work');
  assert.deepEqual(ctx.printed, MIXED_OUTPUT);
  assert.deepEqual(ctx.errors, []);
});

test('dir output is stable regardless of the order the reader returns entries in', () => {
  const shuffled = [...MIXED_ENTRIES].reverse();
  const first = runDir(new FakeDirectoryReader().setEntries('/work', MIXED_ENTRIES), '/work');
  const second = runDir(new FakeDirectoryReader().setEntries('/work', shuffled), '/work');
  assert.deepEqual(first.printed, second.printed);
});

test('dir reports an empty directory', () => {
  const reader = new FakeDirectoryReader().setEntries('/empty', []);
  assert.deepEqual(runDir(reader, '/empty').printed, ['(empty directory)']);
});

test('dir reports a read failure without throwing and keeps working afterwards', () => {
  const reader = new FakeDirectoryReader().failFor('/missing');
  const ctx = new RecordingCommandContext('/missing');
  assert.doesNotThrow(() => new DirCommand(reader).execute([], ctx));
  assert.deepEqual(ctx.errorLines, ['error: cannot read directory: /missing']);
  assert.deepEqual(ctx.printed, []);

  // 出错不破坏后续命令：同一个读者换一个目录仍能正常列出。
  reader.setEntries('/work', [new DirectoryEntry('a.svg', 'file')]);
  assert.deepEqual(runDir(reader, '/work').printed, ['[FILE]  a.svg']);
});

test('dir works without a document and rejects arguments', () => {
  const reader = new FakeDirectoryReader().setEntries('/work', MIXED_ENTRIES);
  const ctx = new RecordingCommandContext('/work');
  assert.equal(ctx.document, undefined);
  assert.doesNotThrow(() => new DirCommand(reader).execute([], ctx));
  assert.deepEqual(ctx.printed, MIXED_OUTPUT);
  assert.equal(new DirCommand(reader).mutatesDocument, false);

  const withArgs = runDir(reader, '/work', ['extra']);
  assert.deepEqual(withArgs.errorLines, ['error: usage: dir']);
  assert.deepEqual(withArgs.printed, []);
});

test('dir works with the real file system adapter on a fixed temporary directory', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-dir-real-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'docs'));
    fs.mkdirSync(path.join(tmpDir, 'plugins'));
    fs.writeFileSync(path.join(tmpDir, 'demo.svg'), '<svg/>', 'utf-8');
    fs.writeFileSync(path.join(tmpDir, 'package.json'), '{}', 'utf-8');
    fs.writeFileSync(path.join(tmpDir, '.hidden'), 'hidden', 'utf-8');

    const ctx = new RecordingCommandContext(tmpDir);
    new DirCommand(new NodeFileSystemDirectoryReader()).execute([], ctx);
    assert.deepEqual(ctx.printed, MIXED_OUTPUT);
    assert.deepEqual(ctx.errors, []);

    // 空目录
    const emptyCtx = new RecordingCommandContext(path.join(tmpDir, 'docs'));
    new DirCommand(new NodeFileSystemDirectoryReader()).execute([], emptyCtx);
    assert.deepEqual(emptyCtx.printed, ['(empty directory)']);

    // 不存在的目录：报错但不抛异常
    const missing = path.join(tmpDir, 'nope');
    const missingCtx = new RecordingCommandContext(missing);
    assert.doesNotThrow(() =>
      new DirCommand(new NodeFileSystemDirectoryReader()).execute([], missingCtx)
    );
    assert.deepEqual(missingCtx.errorLines, [`error: cannot read directory: ${missing}`]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('dir classifies symbolic links by their target without following them', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-dir-link-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'docs'));
    fs.writeFileSync(path.join(tmpDir, 'demo.svg'), '<svg/>', 'utf-8');
    try {
      fs.symlinkSync(path.join(tmpDir, 'docs'), path.join(tmpDir, 'linked-docs'), 'dir');
      fs.symlinkSync(path.join(tmpDir, 'demo.svg'), path.join(tmpDir, 'linked.svg'), 'file');
    } catch {
      // 某些文件系统不允许创建符号链接：跳过该用例的断言。
      return;
    }

    const ctx = new RecordingCommandContext(tmpDir);
    new DirCommand(new NodeFileSystemDirectoryReader()).execute([], ctx);
    assert.deepEqual(ctx.printed, [
      '[DIR]  docs',
      '[DIR]  linked-docs',
      '[FILE]  demo.svg',
      '[FILE]  linked.svg',
    ]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('dir registers through the Command extension point and declares its manifest', () => {
  const registry = bootstrapWithPlugins([dirPlugin]);
  const command = registry.getCommand('dir');
  assert.ok(command, 'dir must be registered via PluginContext.registerCommand');
  assert.equal(command?.name, 'dir');
  assert.equal(command?.usage, 'dir');
  assert.equal(command?.mutatesDocument, false);
  assert.ok((command?.description ?? '').length > 0, 'help text is provided by the plugin');

  const manifest = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '..', '..', 'packages', 'plugins', 'plugin-command-dir', 'package.json'),
      'utf-8'
    )
  ) as { contributes: { commands: string[] } };
  assert.deepEqual(manifest.contributes.commands, ['dir']);
});

test('dir loads through configuration assembly (plugins.config.json)', () => {
  const registry = new PluginRegistry();
  const errors: string[] = [];
  loadPluginsFromConfig(path.resolve(__dirname, '..', '..', 'plugins.config.json'), registry, (msg) =>
    errors.push(msg)
  );
  assert.deepEqual(errors, []);
  assert.ok(registry.getCommand('dir'), 'dir must be registered by the config loader');
});

test('dir output is byte-identical under code assembly and config assembly', () => {
  const tmpCwd = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-dir-ab-cwd-'));
  const tmpCfg = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-dir-ab-cfg-'));
  try {
    fs.mkdirSync(path.join(tmpCwd, 'docs'));
    fs.writeFileSync(path.join(tmpCwd, 'demo.svg'), '<svg/>', 'utf-8');
    fs.writeFileSync(path.join(tmpCwd, 'package.json'), '{}', 'utf-8');

    // 方式 B：临时配置文件，模块路径直接指向仓库内的插件包目录。
    const pluginDir = path.resolve(
      __dirname,
      '..',
      '..',
      'packages',
      'plugins',
      'plugin-command-dir'
    );
    const configPath = path.join(tmpCfg, 'plugins.config.json');
    fs.writeFileSync(
      configPath,
      JSON.stringify({ plugins: [{ module: pluginDir }] }),
      'utf-8'
    );

    // 方式 A：代码装配
    const registryA = bootstrapWithPlugins([dirPlugin]);
    // 方式 B：配置装配
    const registryB = new PluginRegistry();
    const errors: string[] = [];
    loadPluginsFromConfig(configPath, registryB, (msg) => errors.push(msg));
    assert.deepEqual(errors, []);

    const commandA = registryA.getCommand('dir');
    const commandB = registryB.getCommand('dir');
    assert.ok(commandA && commandB, 'both assembly methods must provide the same command');
    if (!commandA || !commandB) return;
    assert.equal(commandA.name, commandB.name);
    assert.equal(commandA.usage, commandB.usage);
    assert.equal(commandA.description, commandB.description);

    const ctxA = new RecordingCommandContext(tmpCwd);
    const ctxB = new RecordingCommandContext(tmpCwd);
    commandA.execute([], ctxA);
    commandB.execute([], ctxB);
    assert.deepEqual(ctxA.printed, ctxB.printed);
    assert.deepEqual(ctxA.errorLines, ctxB.errorLines);
    assert.deepEqual(ctxA.printed, [
      '[DIR]  docs',
      '[FILE]  demo.svg',
      '[FILE]  package.json',
    ]);
  } finally {
    fs.rmSync(tmpCwd, { recursive: true, force: true });
    fs.rmSync(tmpCfg, { recursive: true, force: true });
  }
});

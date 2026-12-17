import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';
import { SvgNode } from '../packages/core';
import { bootstrapWithPlugins } from '../packages/host/bootstrap';
import { loadPluginsFromConfig } from '../packages/host/loader';
import { PluginRegistry } from '../packages/host/registry';
import statsPlugin from '../packages/plugins/plugin-command-stats';
import { StatsCommand } from '../packages/plugins/plugin-command-stats/StatsCommand';
import { FakeSvgDocumentView } from './support/FakeSvgDocumentView';
import { FakeSvgNode } from './support/FakeSvgNode';
import { RecordingCommandContext } from './support/RecordingCommandContext';

const leaf = (id: string, tagName: string): SvgNode => new FakeSvgNode(id, tagName, false);
const container = (id: string, tagName: string, children: SvgNode[]): SvgNode =>
  new FakeSvgNode(id, tagName, true, children);

function runStats(root: SvgNode | undefined, args: string[] = []): RecordingCommandContext {
  // root 为 undefined 表示"文档存在但没有根节点"，与"没有文档"（ctx.document 为空）不同。
  const view = new FakeSvgDocumentView(root);
  const ctx = new RecordingCommandContext(process.cwd(), view);
  new StatsCommand().execute(args, ctx);
  return ctx;
}

test('stats counts leaves in first-appearance order, containers without the svg root', () => {
  const root = container('svg', 'svg', [
    leaf('bg', 'rect'),
    leaf('title', 'text'),
    leaf('c1', 'circle'),
    container('markers', 'g', [leaf('c2', 'circle'), leaf('box2', 'rect')]),
    container('n1', 'box', [leaf('n1-rect', 'rect'), leaf('n1-label', 'text')]),
  ]);
  const ctx = runStats(root);
  assert.deepEqual(ctx.printed, ['rect: 3  text: 2  circle: 2  (total 7, containers 2)']);
  assert.deepEqual(ctx.errors, []);
});

test('stats reports an empty document', () => {
  assert.deepEqual(runStats(container('svg', 'svg', [])).printed, ['(total 0, containers 0)']);
  assert.deepEqual(runStats(undefined).printed, ['(total 0, containers 0)']);
});

test('stats counts containers without leaves', () => {
  const root = container('svg', 'svg', [container('g1', 'g', []), container('n1', 'box', [])]);
  assert.deepEqual(runStats(root).printed, ['(total 0, containers 2)']);
});

test('stats requires a document and rejects arguments', () => {
  const noDoc = new RecordingCommandContext(process.cwd(), undefined);
  new StatsCommand().execute([], noDoc);
  assert.deepEqual(noDoc.errorLines, ["error: no document. use 'init' or 'read' first"]);
  assert.deepEqual(noDoc.printed, []);

  const withArgs = runStats(container('svg', 'svg', []), ['extra']);
  assert.deepEqual(withArgs.errorLines, ['error: usage: stats']);
  assert.deepEqual(withArgs.printed, []);
});

test('stats is a read-only command', () => {
  const root = container('svg', 'svg', [leaf('r1', 'rect')]);
  const ctx = runStats(root);
  assert.deepEqual(ctx.printed, ['rect: 1  (total 1, containers 0)']);
  assert.equal(new StatsCommand().mutatesDocument, false);
});

test('stats registers through the Command extension point', () => {
  const registry = bootstrapWithPlugins([statsPlugin]);
  const command = registry.getCommand('stats');
  assert.ok(command, 'stats must be registered via PluginContext.registerCommand');
  assert.equal(command?.name, 'stats');
  assert.equal(command?.usage, 'stats');
  assert.equal(command?.mutatesDocument, false);
  assert.ok((command?.description ?? '').length > 0, 'help text is provided by the plugin');
  assert.equal(registry.getCommand('stats-stub'), undefined);
});

test('stats package manifest contributes exactly the registered command', () => {
  const manifest = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '..', '..', 'packages', 'plugins', 'plugin-command-stats', 'package.json'),
      'utf-8'
    )
  ) as { name: string; contributes: { commands: string[] } };
  const registry = new PluginRegistry();
  const staging = registry.createStagingContext();
  statsPlugin.activate(staging.ctx);
  assert.deepEqual(staging.getSnapshot().commands, manifest.contributes.commands);
  assert.deepEqual(manifest.contributes.commands, ['stats']);
});

test('stats loads through configuration assembly (plugins.config.json)', () => {
  const registry = new PluginRegistry();
  const errors: string[] = [];
  loadPluginsFromConfig(path.resolve(__dirname, '..', '..', 'plugins.config.json'), registry, (msg) =>
    errors.push(msg)
  );
  assert.deepEqual(errors, []);
  const command = registry.getCommand('stats');
  assert.ok(command, 'stats must be registered by the config loader');
  assert.equal(command?.name, 'stats');
});

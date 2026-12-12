import test from 'node:test';
import assert from 'node:assert/strict';
import { bootstrapWithPlugins } from '../packages/host/bootstrap';
import { PluginRegistry } from '../packages/host/registry';
import commandStubPlugin from '../packages/plugins/plugin-commands-stub';

test('bootstrapWithPlugins registers command stub via PluginContext', () => {
  const registry = bootstrapWithPlugins([commandStubPlugin]);
  const cmd = registry.getCommand('stats-stub');
  assert.ok(cmd, 'stats-stub command should be registered');
  assert.equal(cmd.mutatesDocument, false);
});

test('staging rollback discards partial registrations on activation error', () => {
  const registry = new PluginRegistry();
  const { ctx, rollback } = registry.createStagingContext();

  ctx.registerCommand({
    name: 'temp-cmd',
    description: 'temp',
    usage: 'temp',
    mutatesDocument: false,
    execute() {},
  });

  rollback();
  assert.equal(registry.getCommand('temp-cmd'), undefined);
});

test('duplicate registration throws error with category and name', () => {
  const registry = new PluginRegistry();
  const first = registry.createStagingContext();
  first.ctx.registerCommand({
    name: 'dup-cmd',
    description: 'dup',
    usage: 'dup',
    mutatesDocument: false,
    execute() {},
  });
  first.commit();

  const second = registry.createStagingContext();
  assert.throws(
    () => {
      second.ctx.registerCommand({
        name: 'dup-cmd',
        description: 'dup2',
        usage: 'dup2',
        mutatesDocument: false,
        execute() {},
      });
    },
    /duplicate registration: commands\/dup-cmd/
  );
});

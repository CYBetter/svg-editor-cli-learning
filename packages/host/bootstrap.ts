import { PluginModule } from '../core';
import { loadPluginsFromConfig } from './loader';
import { PluginRegistry } from './registry';

export function bootstrapWithPlugins(plugins: PluginModule[]): PluginRegistry {
  const registry = new PluginRegistry();
  for (const plugin of plugins) {
    const { ctx, commit, rollback } = registry.createStagingContext();
    try {
      plugin.activate(ctx);
      commit();
    } catch (err) {
      rollback();
      throw err;
    }
  }
  return registry;
}

export function bootstrapFromConfig(configPath: string): PluginRegistry {
  const registry = new PluginRegistry();
  loadPluginsFromConfig(configPath, registry);
  return registry;
}

import { PluginContext, PluginModule } from '../../core';
import { SHAPE_PROVIDERS } from './providers';

const plugin: PluginModule = {
  activate(ctx: PluginContext): void {
    for (const provider of SHAPE_PROVIDERS) ctx.registerShape(provider);
  },
};

export default plugin;

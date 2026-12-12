import { CommandContext, PluginContext, PluginModule } from '../../core';

const plugin: PluginModule = {
  activate(ctx: PluginContext): void {
    ctx.registerCommand({
      name: 'stats-stub',
      description: 'Placeholder command stub',
      usage: 'stats-stub',
      mutatesDocument: false,
      execute(_args: string[], cmdCtx: CommandContext): void {
        cmdCtx.print('(total 0, containers 0)');
      },
    });
  },
};

export default plugin;

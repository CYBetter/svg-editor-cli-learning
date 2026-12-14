import { PluginContext, PluginModule } from '../../core';
import { StatsCommand } from './StatsCommand';

/** 命令插件 `stats`：通过 Command 扩展点接入内核，注册名为 `stats`。 */
const plugin: PluginModule = {
  activate(ctx: PluginContext): void {
    ctx.registerCommand(new StatsCommand());
  },
};

export default plugin;

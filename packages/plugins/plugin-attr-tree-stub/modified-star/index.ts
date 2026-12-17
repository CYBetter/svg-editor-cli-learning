import type { PluginModule } from '../../../core';
import { ModifiedStarDecorator } from './ModifiedStarDecorator';

const plugin: PluginModule = {
  activate(ctx): void {
    ctx.registerTreeDecorator(new ModifiedStarDecorator());
  },
};

export default plugin;
export { ModifiedStarDecorator };

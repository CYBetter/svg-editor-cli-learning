import type { PluginModule } from '../../../core';
import { BoxAttributeHandler } from './BoxAttributeHandler';

const plugin: PluginModule = {
  activate(ctx): void {
    ctx.registerAttributeHandler(new BoxAttributeHandler('fill'));
    ctx.registerAttributeHandler(new BoxAttributeHandler('label'));
  },
};

export default plugin;
export { BoxAttributeHandler };

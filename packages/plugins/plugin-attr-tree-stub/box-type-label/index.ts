import type { PluginModule } from '../../../core';
import { BoxTypeLabelDecorator } from './BoxTypeLabelDecorator';

const plugin: PluginModule = {
  activate(ctx): void {
    ctx.registerTreeDecorator(new BoxTypeLabelDecorator());
  },
};

export default plugin;
export { BoxTypeLabelDecorator };

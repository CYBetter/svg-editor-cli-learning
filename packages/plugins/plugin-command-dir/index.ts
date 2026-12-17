import { PluginContext, PluginModule } from '../../core';
import { DirCommand } from './DirCommand';
import { NodeFileSystemDirectoryReader } from './NodeFileSystemDirectoryReader';

/** 命令插件 `dir`：通过 Command 扩展点接入内核，注册名为 `dir`。 */
const plugin: PluginModule = {
  activate(ctx: PluginContext): void {
    // 真实装配：把 Node 文件系统适配器注入命令；命令本身只认识 DirectoryReader 接口。
    ctx.registerCommand(new DirCommand(new NodeFileSystemDirectoryReader()));
  },
};

export default plugin;

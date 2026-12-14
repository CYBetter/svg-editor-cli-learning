import { AttributeHandler } from './extension-points/attribute-handler';
import { Command } from './extension-points/command';
import { ShapeProvider } from './extension-points/shape-provider';
import { TreeDecorator } from './extension-points/tree-decorator';

export interface PluginContext {
  readonly options: Record<string, unknown>;
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: Command): void;
  registerTreeDecorator(decorator: TreeDecorator): void;
  registerAttributeHandler(handler: AttributeHandler): void;
}

export interface PluginModule {
  activate(ctx: PluginContext): void;
}

/**
 * 内核侧只读扩展注册表视图（内核仅依赖此接口，不依赖宿主具体实现）。
 */
export interface ExtensionRegistryView {
  getShape(type: string): ShapeProvider | undefined;
  getAllShapes(): readonly ShapeProvider[];
  getCommand(name: string): Command | undefined;
  getAllCommands(): readonly Command[];
  getAllDecorators(): readonly TreeDecorator[];
  getAllAttributeHandlers(): readonly AttributeHandler[];
}

export interface PluginManifest {
  name?: string;
  contributes?: {
    shapes?: string[];
    commands?: string[];
    decorators?: string[];
    attributes?: string[];
  };
}

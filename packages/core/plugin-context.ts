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

export interface PluginManifest {
  name?: string;
  contributes?: {
    shapes?: string[];
    commands?: string[];
    decorators?: string[];
    attributes?: string[];
  };
}

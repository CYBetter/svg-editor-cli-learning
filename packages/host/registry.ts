import {
  AttributeHandler,
  Command,
  ExtensionRegistryView,
  PluginContext,
  ShapeProvider,
  TreeDecorator,
} from '../core';

export interface RegisteredSnapshot {
  shapes: string[];
  commands: string[];
  decorators: string[];
  attributes: string[];
}

export class PluginRegistry implements ExtensionRegistryView {
  private readonly shapes = new Map<string, ShapeProvider>();
  private readonly commands = new Map<string, Command>();
  private readonly decorators = new Map<string, TreeDecorator>();
  private readonly attributes = new Map<string, AttributeHandler>();

  createStagingContext(options: Record<string, unknown> = {}): {
    ctx: PluginContext;
    getSnapshot: () => RegisteredSnapshot;
    commit: () => RegisteredSnapshot;
    rollback: () => void;
  } {
    const stagedShapes = new Map<string, ShapeProvider>();
    const stagedCommands = new Map<string, Command>();
    const stagedDecorators = new Map<string, TreeDecorator>();
    const stagedAttributes = new Map<string, AttributeHandler>();

    const checkDuplicate = (
      category: string,
      name: string,
      committed: Map<string, unknown>,
      staged: Map<string, unknown>
    ): void => {
      if (committed.has(name) || staged.has(name)) {
        throw new Error(`duplicate registration: ${category}/${name}`);
      }
    };

    const ctx: PluginContext = {
      options,
      registerShape: (provider: ShapeProvider) => {
        checkDuplicate('shapes', provider.type, this.shapes, stagedShapes);
        stagedShapes.set(provider.type, provider);
      },
      registerCommand: (command: Command) => {
        checkDuplicate('commands', command.name, this.commands, stagedCommands);
        stagedCommands.set(command.name, command);
      },
      registerTreeDecorator: (decorator: TreeDecorator) => {
        checkDuplicate('decorators', decorator.name, this.decorators, stagedDecorators);
        stagedDecorators.set(decorator.name, decorator);
      },
      registerAttributeHandler: (handler: AttributeHandler) => {
        checkDuplicate('attributes', handler.name, this.attributes, stagedAttributes);
        stagedAttributes.set(handler.name, handler);
      },
    };

    const getSnapshot = (): RegisteredSnapshot => ({
      shapes: [...stagedShapes.keys()],
      commands: [...stagedCommands.keys()],
      decorators: [...stagedDecorators.keys()],
      attributes: [...stagedAttributes.keys()],
    });

    const commit = (): RegisteredSnapshot => {
      for (const [k, v] of stagedShapes) this.shapes.set(k, v);
      for (const [k, v] of stagedCommands) this.commands.set(k, v);
      for (const [k, v] of stagedDecorators) this.decorators.set(k, v);
      for (const [k, v] of stagedAttributes) this.attributes.set(k, v);
      return getSnapshot();
    };

    const rollback = (): void => {
      stagedShapes.clear();
      stagedCommands.clear();
      stagedDecorators.clear();
      stagedAttributes.clear();
    };

    return { ctx, getSnapshot, commit, rollback };
  }

  getShape(type: string): ShapeProvider | undefined {
    return this.shapes.get(type);
  }

  getAllShapes(): readonly ShapeProvider[] {
    return [...this.shapes.values()];
  }

  getCommand(name: string): Command | undefined {
    return this.commands.get(name);
  }

  getAllCommands(): Command[] {
    return [...this.commands.values()];
  }

  getAllDecorators(): TreeDecorator[] {
    return [...this.decorators.values()];
  }

  getAllAttributeHandlers(): AttributeHandler[] {
    return [...this.attributes.values()];
  }
}

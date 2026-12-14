import { ExtensionRegistryView, PluginModule } from '../packages/core';
import { bootstrapFromConfig, bootstrapWithPlugins } from '../packages/host/bootstrap';
import { EditorSession } from './application/EditorSession';
import { CliApp } from './cli/CliApp';
import { CommandDispatcher } from './cli/CommandDispatcher';
import { SvgFileStore } from './infrastructure/SvgFileStore';

export class Main {
  static parseConfigArg(argv: readonly string[]): string | undefined {
    const idx = argv.indexOf('--config');
    if (idx >= 0 && idx + 1 < argv.length) {
      return argv[idx + 1];
    }
    return undefined;
  }

  static async runWithRegistry(registry: ExtensionRegistryView): Promise<void> {
    const files = new SvgFileStore();
    const session = new EditorSession(files, files, registry);
    const dispatcher = new CommandDispatcher(registry);
    await new CliApp(session, dispatcher).run();
  }

  /** 方式 A：组合根显式装配入口 */
  static async runWithPlugins(plugins: PluginModule[]): Promise<void> {
    const registry = bootstrapWithPlugins(plugins);
    await Main.runWithRegistry(registry);
  }

  static async run(argv: readonly string[] = process.argv.slice(2)): Promise<void> {
    const configPath = Main.parseConfigArg(argv);
    const registry = configPath
      ? bootstrapFromConfig(configPath, msg => process.stderr.write(`${msg}\n`))
      : bootstrapWithPlugins([]);
    await Main.runWithRegistry(registry);
  }
}

if (require.main === module) {
  void Main.run().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`error: ${message.replace(/[\r\n]+/g, ' ')}\n`);
    process.exitCode = 1;
  });
}

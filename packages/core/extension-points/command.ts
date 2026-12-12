import { SvgDocumentView } from '../model/shape';

export interface CommandContext {
  readonly cwd: string;
  readonly document?: SvgDocumentView;
  print(line: string): void;
  printError(message: string): void;
}

/**
 * 扩展点 2：命令（Command）
 */
export interface Command {
  readonly name: string;
  readonly description: string;
  readonly usage: string;
  readonly mutatesDocument: boolean;
  execute(args: string[], ctx: CommandContext): void;
}

import { CommandContext, SvgDocumentView } from '../../packages/core';

/**
 * 命令插件测试用的 `CommandContext` 替身：记录 `print` 与 `printError` 的输出。
 *
 * 约定：插件调用 `printError(message)` 时只传消息本身，`error: ` 前缀由宿主添加；
 * `errorLines` 按该约定拼出宿主实际打印的行，供断言使用。
 */
export class RecordingCommandContext implements CommandContext {
  readonly cwd: string;
  readonly document?: SvgDocumentView;
  readonly printed: string[] = [];
  readonly errors: string[] = [];

  constructor(cwd: string = process.cwd(), document?: SvgDocumentView) {
    this.cwd = cwd;
    this.document = document;
  }

  print(line: string): void {
    this.printed.push(line);
  }

  printError(message: string): void {
    this.errors.push(message);
  }

  /** 宿主实际输出的错误行（`error: ` + 消息）。 */
  get errorLines(): string[] {
    return this.errors.map((message) => `error: ${message}`);
  }
}

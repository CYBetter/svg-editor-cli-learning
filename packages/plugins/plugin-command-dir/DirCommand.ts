import { Command, CommandContext } from '../../core';
import { DirectoryEntry } from './DirectoryEntry';
import { DirectoryReader } from './DirectoryReader';

/**
 * 命令插件 `dir`：列出当前工作目录的直接子项。
 *
 * 规则（对应实验要求 §2.2）：
 * - 无参数；目录在前、文件在后，各组按名称升序；
 * - 每行 `[DIR]  name` / `[FILE]  name`（标记后两个空格）；含隐藏项，不含 `.` 与 `..`；
 * - 空目录输出 `(empty directory)`；读取失败经 `printError` 报告
 *   `cannot read directory: <path>` 后正常返回，不影响后续命令；
 * - 不依赖 SVG 文档（不读 `ctx.document`），不改变文档、dirty 状态与 undo/redo 历史；
 * - 只通过 `DirectoryReader` 访问文件系统（适配器模式，命令本身不认识 `fs`）。
 */
export class DirCommand implements Command {
  readonly name = 'dir';
  readonly usage = 'dir';
  readonly description = '列出当前工作目录的直接子项';
  readonly mutatesDocument = false;

  private readonly reader: DirectoryReader;

  constructor(reader: DirectoryReader) {
    this.reader = reader;
  }

  execute(args: string[], ctx: CommandContext): void {
    if (args.length > 0) {
      ctx.printError(`usage: ${this.usage}`);
      return;
    }

    let entries: readonly DirectoryEntry[];
    try {
      entries = this.reader.read(ctx.cwd);
    } catch {
      ctx.printError(`cannot read directory: ${ctx.cwd}`);
      return;
    }

    if (entries.length === 0) {
      ctx.print('(empty directory)');
      return;
    }

    for (const entry of [...entries].sort(DirCommand.compareEntries)) {
      ctx.print(`[${entry.isDirectory ? 'DIR' : 'FILE'}]  ${entry.name}`);
    }
  }

  /**
   * 目录在前、文件在后；组内按名称升序。
   * 用 UTF-16 码位比较而不是 localeCompare：结果不依赖机器区域设置，
   * 同一输入在任何装配方式下输出逐字节一致。
   */
  private static compareEntries(a: DirectoryEntry, b: DirectoryEntry): number {
    if (a.kind !== b.kind) return a.isDirectory ? -1 : 1;
    if (a.name < b.name) return -1;
    if (a.name > b.name) return 1;
    return 0;
  }
}

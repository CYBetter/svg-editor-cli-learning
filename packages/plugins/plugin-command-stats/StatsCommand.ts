import { Command, CommandContext, SvgNode } from '../../core';

/**
 * 命令插件 `stats`：统计当前文档的叶子图形数量与容器数量。
 *
 * 规则（对应实验要求 §2.1）：
 * - 从画布子节点按当前子节点顺序深度优先遍历，根 svg 节点不计入；
 * - 普通 `g` 与复合图形（如 `box`）只计入 containers，其内部叶子照常计数；
 * - 叶子按图形类型（`SvgNode.tagName`）计数，类型顺序按首次出现顺序；
 * - `total` 为所有叶子数量；空文档输出 `(total 0, containers 0)`；
 * - 只读命令：不修改文档，不进入 undo 栈（`mutatesDocument = false`）。
 */
export class StatsCommand implements Command {
  readonly name = 'stats';
  readonly usage = 'stats';
  readonly description = '统计叶子图形数量与容器数量';
  readonly mutatesDocument = false;

  execute(args: string[], ctx: CommandContext): void {
    if (args.length > 0) {
      ctx.printError(`usage: ${this.usage}`);
      return;
    }

    const document = ctx.document;
    if (document === undefined) {
      ctx.printError("no document. use 'init' or 'read' first");
      return;
    }

    const leafCounts = new Map<string, number>();
    let total = 0;
    let containers = 0;

    const visit = (nodes: ReadonlyArray<SvgNode>): void => {
      for (const node of nodes) {
        if (node.isContainer) {
          containers += 1;
          visit(node.getChildren());
          continue;
        }
        leafCounts.set(node.tagName, (leafCounts.get(node.tagName) ?? 0) + 1);
        total += 1;
      }
    };

    const root = document.getRoot();
    if (root !== undefined) visit(root.getChildren());

    const pairs = [...leafCounts.entries()].map(([type, count]) => `${type}: ${count}`);
    const summary = `(total ${total}, containers ${containers})`;
    ctx.print(pairs.length > 0 ? `${pairs.join('  ')}  ${summary}` : summary);
  }
}

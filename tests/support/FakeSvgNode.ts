import { SvgNode } from '../../packages/core';

/**
 * 命令插件测试用的 `SvgNode` 替身：只读访问正常，任何写操作都会抛错，
 * 这样一旦插件错误地修改文档，测试会立刻失败。
 */
export class FakeSvgNode implements SvgNode {
  readonly id: string;
  readonly tagName: string;
  readonly isContainer: boolean;
  private readonly children: ReadonlyArray<SvgNode>;

  constructor(id: string, tagName: string, isContainer: boolean, children: ReadonlyArray<SvgNode> = []) {
    this.id = id;
    this.tagName = tagName;
    this.isContainer = isContainer;
    this.children = children;
  }

  getAttribute(_name: string): string | undefined {
    return undefined;
  }

  setAttribute(_name: string, _value: string): void {
    throw new Error('command plugin must not mutate the document');
  }

  getTextContent(): string | undefined {
    return undefined;
  }

  setTextContent(_text: string): void {
    throw new Error('command plugin must not mutate the document');
  }

  getChildren(): ReadonlyArray<SvgNode> {
    return this.children;
  }
}

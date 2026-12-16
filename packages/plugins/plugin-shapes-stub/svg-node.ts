import { SvgNode } from '../../core';

/**
 * 一个可独立构造的 SvgNode 实现，供 ShapeProvider.create 产出“游离节点树”。
 * 说明：当前内核尚未把注册表接入文档模型，本实现作为一个契约合规的产出对象，
 * 待船长在内核侧把 ShapeProvider 的返回节点接入 SvgDocument 后即可直接使用。
 */
export class SimpleSvgNode implements SvgNode {
  private readonly attrs = new Map<string, string>();
  private text: string | undefined;
  private readonly childList: SimpleSvgNode[] = [];

  constructor(
    readonly id: string,
    readonly tagName: string,
    attributes: Record<string, string> = {},
    children: SimpleSvgNode[] = [],
    text?: string,
  ) {
    for (const [name, value] of Object.entries(attributes)) this.attrs.set(name, value);
    this.childList.push(...children);
    this.text = text;
  }

  get isContainer(): boolean {
    return this.tagName === 'g' || this.tagName === 'svg';
  }

  getAttribute(name: string): string | undefined {
    return this.attrs.get(name);
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }

  getTextContent(): string | undefined {
    return this.text;
  }

  setTextContent(text: string): void {
    this.text = text;
  }

  getChildren(): ReadonlyArray<SvgNode> {
    return this.childList;
  }

  addChild(child: SimpleSvgNode): void {
    this.childList.push(child);
  }
}

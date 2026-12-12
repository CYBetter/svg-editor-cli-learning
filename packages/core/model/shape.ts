/**
 * 内核公开的 SVG 节点抽象（插件可依赖此抽象，不得依赖内核内部实现）。
 */
export interface SvgNode {
  readonly id: string;
  readonly tagName: string;
  readonly isContainer: boolean;
  getAttribute(name: string): string | undefined;
  setAttribute(name: string, value: string): void;
  getTextContent(): string | undefined;
  setTextContent(text: string): void;
  getChildren(): ReadonlyArray<SvgNode>;
}

/**
 * 内核公开的 SVG 文档只读/受控访问接口。
 */
export interface SvgDocumentView {
  readonly width: number;
  readonly height: number;
  readonly dirty: boolean;
  getRoot(): SvgNode | undefined;
  findById(id: string): SvgNode | undefined;
  hasId(id: string): boolean;
}

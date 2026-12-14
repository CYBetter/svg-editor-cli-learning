import { AttributeMutationContext, SvgDocumentView, SvgNode } from '../../packages/core';
import { Shape } from './Shape';
import { SvgDocument } from './SvgDocument';

/**
 * 将内核 Shape 适配为 packages/core 公开的 SvgNode 接口，保持领域对象封装。
 */
export class ShapeNodeAdapter implements SvgNode {
  constructor(private readonly shape: Shape) {}

  get id(): string {
    return this.shape.id;
  }

  get tagName(): string {
    return this.shape.tagName;
  }

  get isContainer(): boolean {
    return this.shape.isContainer;
  }

  getAttribute(name: string): string | undefined {
    return this.shape.getAttribute(name);
  }

  setAttribute(name: string, value: string): void {
    this.shape.setAttribute(name, value);
  }

  getTextContent(): string | undefined {
    return this.shape.getTextContent();
  }

  setTextContent(text: string): void {
    this.shape.setAttribute('text', text);
  }

  getChildren(): ReadonlyArray<SvgNode> {
    return this.shape.getChildren().map(child => new ShapeNodeAdapter(child));
  }
}

/**
 * 将画布根节点适配为 SvgNode（供 TreeDecorator 装饰根 svg 行以及 stats 遍历）。
 */
export class RootCanvasNodeAdapter implements SvgNode {
  constructor(private readonly document: SvgDocument) {}

  get id(): string {
    return 'svg';
  }

  get tagName(): string {
    return 'svg';
  }

  get isContainer(): boolean {
    return true;
  }

  getAttribute(name: string): string | undefined {
    if (name === 'width') return String(this.document.canvasWidth);
    if (name === 'height') return String(this.document.canvasHeight);
    return undefined;
  }

  setAttribute(_name: string, _value: string): void {
    throw new Error('cannot set attribute on root svg canvas directly');
  }

  getTextContent(): string | undefined {
    return undefined;
  }

  setTextContent(_text: string): void {
    throw new Error('cannot set text on root svg canvas');
  }

  getChildren(): ReadonlyArray<SvgNode> {
    return this.document.getRoots().map(root => new ShapeNodeAdapter(root));
  }
}

/**
 * 将 SvgDocument 适配为 packages/core 公开的 SvgDocumentView 接口。
 */
export class DocumentViewAdapter implements SvgDocumentView {
  constructor(
    private readonly document: SvgDocument,
    private readonly isDirty: boolean = false
  ) {}

  get width(): number {
    return this.document.canvasWidth;
  }

  get height(): number {
    return this.document.canvasHeight;
  }

  get dirty(): boolean {
    return this.isDirty;
  }

  getRoot(): SvgNode {
    return new RootCanvasNodeAdapter(this.document);
  }

  findById(id: string): SvgNode | undefined {
    const shape = this.document.findOptional(id);
    return shape ? new ShapeNodeAdapter(shape) : undefined;
  }

  hasId(id: string): boolean {
    return this.document.hasId(id);
  }
}

/**
 * 提供给 AttributeHandler 的受控修改上下文（运行在 EditorSession.edit 的克隆快照内）。
 */
export class DocumentAttributeMutationContext implements AttributeMutationContext {
  readonly document: SvgDocumentView;

  constructor(private readonly targetDocument: SvgDocument) {
    this.document = new DocumentViewAdapter(targetDocument, true);
  }

  getShape(shapeId: string): SvgNode | undefined {
    return this.document.findById(shapeId);
  }

  setShapeAttribute(shapeId: string, attr: string, value: string): void {
    const shape = this.targetDocument.find(shapeId);
    shape.setAttribute(attr, value);
  }

  setShapeText(shapeId: string, text: string): void {
    const shape = this.targetDocument.find(shapeId);
    shape.setAttribute('text', text);
  }
}

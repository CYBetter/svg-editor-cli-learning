import { SvgDocumentView, SvgNode } from '../model/shape';

export interface AttributeMutationContext {
  readonly document: SvgDocumentView;
  getShape(shapeId: string): SvgNode | undefined;
  setShapeAttribute(shapeId: string, attr: string, value: string): void;
  setShapeText(shapeId: string, text: string): void;
}

/**
 * 扩展点 4：属性处理器（AttributeHandler）
 */
export interface AttributeHandler {
  readonly name: string;
  readonly priority?: number;
  handles(shapeId: string, attr: string, doc?: SvgDocumentView): boolean;
  apply(shapeId: string, attr: string, value: string, ctx?: AttributeMutationContext): void;
}

import { SvgNode } from '../model/shape';

export type DocumentEvent =
  | { type: 'node-created'; nodeIds: string[] }
  | { type: 'node-modified'; nodeIds: string[] }
  | { type: 'document-saved' }
  | { type: 'document-loaded' }
  | { type: 'undo-redo'; dirty: boolean };

/**
 * 扩展点 3：树标签装饰器（TreeDecorator）
 */
export interface TreeDecorator {
  readonly name: string;
  decorate(node: SvgNode): string | undefined;
  onDocumentEvent?(event: DocumentEvent): void;
}

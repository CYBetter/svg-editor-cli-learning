import { SvgNode } from '../model/shape';

export interface ShapeCreateRequest {
  id: string;
  type: string;
  args: string[];
  parentId?: string;
}

/**
 * 扩展点 1：图形提供者（ShapeProvider）
 */
export interface ShapeProvider {
  readonly type: string;
  create(request: ShapeCreateRequest): SvgNode;
  matches?(node: SvgNode): boolean;
  allowUngroup?(node: SvgNode): boolean;
}

import { SvgDocumentView, SvgNode } from '../../packages/core';

/** 命令插件测试用的 `SvgDocumentView` 替身。 */
export class FakeSvgDocumentView implements SvgDocumentView {
  readonly width: number;
  readonly height: number;
  readonly dirty = false;
  private readonly root?: SvgNode;

  constructor(root?: SvgNode, width = 800, height = 600) {
    this.root = root;
    this.width = width;
    this.height = height;
  }

  getRoot(): SvgNode | undefined {
    return this.root;
  }

  findById(_id: string): SvgNode | undefined {
    return undefined;
  }

  hasId(_id: string): boolean {
    return false;
  }
}

import type { SvgNode, TreeDecorator } from '../../../core';

/** Adds a type label without changing the node or rendering its children. */
export class BoxTypeLabelDecorator implements TreeDecorator {
  readonly name = 'box-type-label';

  decorate(node: SvgNode): string | undefined {
    return node.isContainer && node.tagName === 'g' && node.getAttribute('data-kind') === 'box'
      ? '(box)'
      : undefined;
  }
}

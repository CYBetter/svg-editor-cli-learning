import type { AttributeHandler, AttributeMutationContext, SvgDocumentView, SvgNode } from '../../../core';

type BoxAttribute = 'fill' | 'label';

/** Mutates only through the host's transaction context; owns no history or document state. */
export class BoxAttributeHandler implements AttributeHandler {
  readonly name: string;
  readonly priority = 0;

  constructor(private readonly attribute: BoxAttribute) {
    this.name = `box-${attribute}`;
  }

  handles(shapeId: string, attr: string, doc?: SvgDocumentView): boolean {
    const node = doc?.findById(shapeId);
    return attr === this.attribute && node !== undefined && this.isBox(node);
  }

  apply(shapeId: string, attr: string, value: string, ctx?: AttributeMutationContext): void {
    if (!ctx) throw new Error('box attribute requires a mutation context');
    if (attr !== this.attribute) throw new Error(`unsupported box attribute: ${attr}`);
    const box = ctx.getShape(shapeId);
    if (!box || !this.isBox(box)) throw new Error(`not a box: ${shapeId}`);

    // Validate both required direct children before any write. A global same-id lookup
    // alone could accidentally mutate an unrelated element outside this container.
    const children = box.getChildren();
    const rect = this.part(children, `${shapeId}-rect`, 'rect', shapeId);
    const label = this.part(children, `${shapeId}-label`, 'text', shapeId);
    if (this.attribute === 'fill') {
      ctx.setShapeAttribute(rect.id, 'fill', value);
    } else {
      ctx.setShapeText(label.id, value);
    }
  }

  private isBox(node: SvgNode): boolean {
    return node.isContainer && node.tagName === 'g' && node.getAttribute('data-kind') === 'box';
  }

  private part(children: readonly SvgNode[], id: string, tagName: string, boxId: string): SvgNode {
    const matches = children.filter(child => child.id === id);
    if (matches.length !== 1 || matches[0].tagName !== tagName || matches[0].isContainer) {
      throw new Error(`invalid box structure: ${boxId} (expected direct ${tagName}#${id})`);
    }
    return matches[0];
  }
}

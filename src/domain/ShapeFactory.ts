import { ExtensionRegistryView, SvgNode } from '../../packages/core';
import { CircleShape } from './CircleShape';
import { EllipseShape } from './EllipseShape';
import { GroupShape } from './GroupShape';
import { LineShape } from './LineShape';
import { Numeric } from './Numeric';
import { RectShape } from './RectShape';
import { Shape } from './Shape';
import { TextShape } from './TextShape';

type BuiltinShapeBuilder = (id: string, params?: readonly string[]) => Shape;

/**
 * 图形工厂：内置六种基础图形通过注册表装配，外部图形通过 ExtensionRegistryView (ShapeProvider) 扩展。
 */
export class ShapeFactory {
  private readonly builtins = new Map<string, BuiltinShapeBuilder>([
    ['g', (id, params) => {
      const p = params ?? [];
      if (p.length !== 0) throw new Error('usage: create g <id>');
      return new GroupShape(id);
    }],
    ['rect', (id, params) => {
      const p = params ?? ['0', '0', '0', '0'];
      if (p.length < 4 || p.length > 5) {
        throw new Error('usage: create rect <id> <x> <y> <w> <h> [fill]');
      }
      return new RectShape(
        id,
        Numeric.parse(p[0], 'x'), Numeric.parse(p[1], 'y'),
        Numeric.parse(p[2], 'width'), Numeric.parse(p[3], 'height'),
        p[4]
      );
    }],
    ['circle', (id, params) => {
      const p = params ?? ['0', '0', '0'];
      if (p.length < 3 || p.length > 4) {
        throw new Error('usage: create circle <id> <cx> <cy> <r> [fill]');
      }
      return new CircleShape(
        id,
        Numeric.parse(p[0], 'cx'), Numeric.parse(p[1], 'cy'),
        Numeric.parse(p[2], 'r'), p[3]
      );
    }],
    ['ellipse', (id, params) => {
      const p = params ?? ['0', '0', '0', '0'];
      if (p.length < 4 || p.length > 5) {
        throw new Error('usage: create ellipse <id> <cx> <cy> <rx> <ry> [fill]');
      }
      return new EllipseShape(
        id,
        Numeric.parse(p[0], 'cx'), Numeric.parse(p[1], 'cy'),
        Numeric.parse(p[2], 'rx'), Numeric.parse(p[3], 'ry'), p[4]
      );
    }],
    ['line', (id, params) => {
      const p = params ?? ['0', '0', '0', '0'];
      if (p.length < 4 || p.length > 5) {
        throw new Error('usage: create line <id> <x1> <y1> <x2> <y2> [stroke]');
      }
      return new LineShape(
        id,
        Numeric.parse(p[0], 'x1'), Numeric.parse(p[1], 'y1'),
        Numeric.parse(p[2], 'x2'), Numeric.parse(p[3], 'y2'), p[4]
      );
    }],
    ['text', (id, params) => {
      const p = params ?? ['0', '0', ''];
      if (p.length !== 3) {
        throw new Error('usage: create text <id> <x> <y> "content"');
      }
      return new TextShape(
        id,
        Numeric.parse(p[0], 'x'), Numeric.parse(p[1], 'y'), p[2]
      );
    }],
  ]);

  constructor(private readonly registry?: ExtensionRegistryView) {}

  create(type: string, id: string, params: readonly string[]): Shape {
    const provider = this.registry?.getShape(type);
    if (provider) {
      const node = provider.create({ id, type, args: [...params] });
      return this.materializeNode(node);
    }
    return this.createBuiltin(type, id, params);
  }

  createFromSvg(type: string, id: string, attributes: ReadonlyMap<string, string>, content: string): Shape {
    const shape = this.createBuiltin(type, id);
    shape.restoreSvg(attributes, content);
    return shape;
  }

  private createBuiltin(type: string, id: string, params?: readonly string[]): Shape {
    const builder = this.builtins.get(type);
    if (!builder) {
      throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    }
    return builder(id, params);
  }

  /**
   * 将外部 ShapeProvider 返回的公开 SvgNode 树物化为内核 Shape 树，
   * 使插件无需依赖 src/domain 内部实现即可构造复合图形（如 box）。
   */
  private materializeNode(node: SvgNode): Shape {
    if (node instanceof Shape) {
      return node;
    }
    let shape: Shape;
    if (node.tagName === 'g') {
      shape = new GroupShape(node.id, node.getAttribute('data-kind'));
    } else if (node.tagName === 'rect') {
      shape = new RectShape(
        node.id,
        Numeric.parse(node.getAttribute('x') ?? '0', 'x'),
        Numeric.parse(node.getAttribute('y') ?? '0', 'y'),
        Numeric.parse(node.getAttribute('width') ?? '0', 'width'),
        Numeric.parse(node.getAttribute('height') ?? '0', 'height'),
        node.getAttribute('fill')
      );
    } else if (node.tagName === 'circle') {
      shape = new CircleShape(
        node.id,
        Numeric.parse(node.getAttribute('cx') ?? '0', 'cx'),
        Numeric.parse(node.getAttribute('cy') ?? '0', 'cy'),
        Numeric.parse(node.getAttribute('r') ?? '0', 'r'),
        node.getAttribute('fill')
      );
    } else if (node.tagName === 'ellipse') {
      shape = new EllipseShape(
        node.id,
        Numeric.parse(node.getAttribute('cx') ?? '0', 'cx'),
        Numeric.parse(node.getAttribute('cy') ?? '0', 'cy'),
        Numeric.parse(node.getAttribute('rx') ?? '0', 'rx'),
        Numeric.parse(node.getAttribute('ry') ?? '0', 'ry'),
        node.getAttribute('fill')
      );
    } else if (node.tagName === 'line') {
      shape = new LineShape(
        node.id,
        Numeric.parse(node.getAttribute('x1') ?? '0', 'x1'),
        Numeric.parse(node.getAttribute('y1') ?? '0', 'y1'),
        Numeric.parse(node.getAttribute('x2') ?? '0', 'x2'),
        Numeric.parse(node.getAttribute('y2') ?? '0', 'y2'),
        node.getAttribute('stroke')
      );
    } else if (node.tagName === 'text') {
      shape = new TextShape(
        node.id,
        Numeric.parse(node.getAttribute('x') ?? '0', 'x'),
        Numeric.parse(node.getAttribute('y') ?? '0', 'y'),
        node.getTextContent() ?? ''
      );
    } else {
      throw new Error(`unknown shape type: ${node.tagName} (is the plugin loaded?)`);
    }

    for (const styleAttr of ['fill', 'stroke', 'stroke-width']) {
      const value = node.getAttribute(styleAttr);
      if (value !== undefined) {
        shape.setAttribute(styleAttr, value);
      }
    }

    for (const child of node.getChildren()) {
      shape.appendChild(this.materializeNode(child));
    }
    return shape;
  }
}

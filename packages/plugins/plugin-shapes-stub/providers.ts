import { ShapeProvider } from '../../core';
import { SimpleSvgNode } from './svg-node';

function toNumber(raw: string, name: string): number {
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`invalid ${name}: ${raw}`);
  return value;
}

function format(value: number): string {
  return String(value);
}

export const groupProvider: ShapeProvider = {
  type: 'g',
  create(request) {
    if (request.args.length !== 0) throw new Error('usage: create g <id>');
    return new SimpleSvgNode(request.id, 'g');
  },
};

export const rectProvider: ShapeProvider = {
  type: 'rect',
  create(request) {
    const args = request.args;
    if (args.length < 4 || args.length > 5) {
      throw new Error('usage: create rect <id> <x> <y> <w> <h> [fill]');
    }
    const node = new SimpleSvgNode(request.id, 'rect', {
      x: format(toNumber(args[0], 'x')),
      y: format(toNumber(args[1], 'y')),
      width: format(toNumber(args[2], 'width')),
      height: format(toNumber(args[3], 'height')),
    });
    if (args[4] !== undefined) node.setAttribute('fill', args[4]);
    return node;
  },
};

export const circleProvider: ShapeProvider = {
  type: 'circle',
  create(request) {
    const args = request.args;
    if (args.length < 3 || args.length > 4) {
      throw new Error('usage: create circle <id> <cx> <cy> <r> [fill]');
    }
    const node = new SimpleSvgNode(request.id, 'circle', {
      cx: format(toNumber(args[0], 'cx')),
      cy: format(toNumber(args[1], 'cy')),
      r: format(toNumber(args[2], 'r')),
    });
    if (args[3] !== undefined) node.setAttribute('fill', args[3]);
    return node;
  },
};

export const ellipseProvider: ShapeProvider = {
  type: 'ellipse',
  create(request) {
    const args = request.args;
    if (args.length < 4 || args.length > 5) {
      throw new Error('usage: create ellipse <id> <cx> <cy> <rx> <ry> [fill]');
    }
    const node = new SimpleSvgNode(request.id, 'ellipse', {
      cx: format(toNumber(args[0], 'cx')),
      cy: format(toNumber(args[1], 'cy')),
      rx: format(toNumber(args[2], 'rx')),
      ry: format(toNumber(args[3], 'ry')),
    });
    if (args[4] !== undefined) node.setAttribute('fill', args[4]);
    return node;
  },
};

export const lineProvider: ShapeProvider = {
  type: 'line',
  create(request) {
    const args = request.args;
    if (args.length < 4 || args.length > 5) {
      throw new Error('usage: create line <id> <x1> <y1> <x2> <y2> [stroke]');
    }
    const node = new SimpleSvgNode(request.id, 'line', {
      x1: format(toNumber(args[0], 'x1')),
      y1: format(toNumber(args[1], 'y1')),
      x2: format(toNumber(args[2], 'x2')),
      y2: format(toNumber(args[3], 'y2')),
    });
    if (args[4] !== undefined) node.setAttribute('stroke', args[4]);
    return node;
  },
};

export const textProvider: ShapeProvider = {
  type: 'text',
  create(request) {
    const args = request.args;
    if (args.length !== 3) throw new Error('usage: create text <id> <x> <y> "content"');
    return new SimpleSvgNode(
      request.id,
      'text',
      { x: format(toNumber(args[0], 'x')), y: format(toNumber(args[1], 'y')) },
      [],
      args[2],
    );
  },
};

/**
 * box 复合图形：一个 g 容器（data-kind="box"）内含 rect 与 text 两个子部件。
 * 子部件 id 派生规则：`<id>-rect` 与 `<id>-label`（与 phase_cli_1 §4.4 一致）。
 * 注意：id 全局唯一性校验依赖文档，需在内核接入时由文档侧完成（插件 create 只拿到 args）。
 */
export const boxProvider: ShapeProvider = {
  type: 'box',
  matches(node) {
    return node.getAttribute('data-kind') === 'box';
  },
  allowUngroup() {
    return false;
  },
  create(request) {
    const args = request.args;
    if (args.length !== 5) {
      throw new Error('usage: create box <id> <x> <y> <w> <h> "<title>"');
    }
    const x = toNumber(args[0], 'x');
    const y = toNumber(args[1], 'y');
    const width = toNumber(args[2], 'width');
    const height = toNumber(args[3], 'height');
    const title = args[4];
    const rect = new SimpleSvgNode(`${request.id}-rect`, 'rect', {
      x: format(x),
      y: format(y),
      width: format(width),
      height: format(height),
    });
    const label = new SimpleSvgNode(
      `${request.id}-label`,
      'text',
      { x: format(x + 20), y: format(y + 35) },
      [],
      title,
    );
    return new SimpleSvgNode(request.id, 'g', { 'data-kind': 'box' }, [rect, label]);
  },
};

export const SHAPE_PROVIDERS: readonly ShapeProvider[] = [
  groupProvider,
  rectProvider,
  circleProvider,
  ellipseProvider,
  lineProvider,
  textProvider,
  boxProvider,
];

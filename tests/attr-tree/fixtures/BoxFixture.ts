import type { PluginModule, SvgDocumentView, SvgNode } from '../../../packages/core';

/** Test-only public model, independent of production shape or host implementations. */
export class FixtureNode implements SvgNode {
  constructor(
    readonly id: string,
    readonly tagName: string,
    readonly isContainer: boolean,
    private readonly attributes: Record<string, string> = {},
    private readonly children: SvgNode[] = [],
    private text?: string,
  ) {}
  getAttribute(name: string): string | undefined { return this.attributes[name]; }
  setAttribute(name: string, value: string): void { this.attributes[name] = value; }
  getTextContent(): string | undefined { return this.text; }
  setTextContent(text: string): void { this.text = text; }
  getChildren(): readonly SvgNode[] { return [...this.children]; }
}

export function makeBox(id = 'n1', label = '开始'): FixtureNode {
  return new FixtureNode(id, 'g', true, { 'data-kind': 'box' }, [
    new FixtureNode(`${id}-rect`, 'rect', false,
      { x: '120', y: '100', width: '160', height: '60', fill: 'blue' }),
    new FixtureNode(`${id}-label`, 'text', false, { x: '140', y: '135' }, [], label),
  ]);
}

export function documentOf(...roots: SvgNode[]): SvgDocumentView {
  const root = new FixtureNode('svg', 'svg', true, {}, roots);
  const nodes = new Map<string, SvgNode>();
  const visit = (node: SvgNode): void => {
    nodes.set(node.id, node);
    node.getChildren().forEach(visit);
  };
  visit(root);
  return {
    width: 400, height: 200, dirty: false,
    getRoot: () => root,
    findById: id => nodes.get(id),
    hasId: id => nodes.has(id),
  };
}

const plugin: PluginModule = {
  activate(ctx): void {
    ctx.registerShape({ type: 'box', create: req => makeBox(req.id, req.args[0] ?? '开始') });
  },
};
export default plugin;
